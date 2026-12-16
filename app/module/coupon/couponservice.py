
from datetime import datetime, date, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.env import settings

from app.shared.models.couponmodel import Coupon as CouponModel
from app.shared.models.couponusagesmodel import CouponUsage as CouponUsageModel
from app.shared.models.roommodel import Room
from app.shared.models.hotelmodel import Hotel

from app.module.coupon.couponschema import (
    CouponCreate,
    CouponApply,
    ApplyCouponResponse,
    PriceRequest,
    CalculatePricing,
)


CENT = Decimal("0.01")


# ============================================================
# HELPERS
# ============================================================

def to_decimal(value) -> Decimal:
    return Decimal(str(value if value is not None else 0))


def money(value: Decimal) -> Decimal:
    return value.quantize(
        CENT,
        rounding=ROUND_HALF_UP,
    )


def get_enum_value(value):
    return getattr(value, "value", value)


def now_for(value: datetime) -> datetime:
    now = datetime.now(timezone.utc)

    if value.tzinfo is None:
        return now.replace(tzinfo=None)

    return now


def get_nights(
    check_in: date,
    check_out: date,
) -> int:
    return (check_out - check_in).days


# ============================================================
# COUPON VALIDATION
# ============================================================

def validate_coupon_dates(
    coupon: CouponModel,
) -> None:

    if not coupon.is_active:
        raise HTTPException(
            status_code=400,
            detail="Coupon is inactive",
        )

    now = now_for(coupon.valid_from)

    if now < coupon.valid_from or now > coupon.valid_until:
        raise HTTPException(
            status_code=400,
            detail="Coupon is invalid or expired",
        )

    if (
        coupon.usage_limit is not None
        and coupon.used_count >= coupon.usage_limit
    ):
        raise HTTPException(
            status_code=400,
            detail="Coupon usage limit exceeded",
        )


# ============================================================
# CALCULATE COUPON DISCOUNT
# ============================================================

def calculate_discount(
    coupon: CouponModel,
    booking_amount: Decimal,
) -> Decimal:

    coupon_type = get_enum_value(coupon.type)
    value = to_decimal(coupon.value)

    if coupon_type == "percentage":

        discount = (
            booking_amount
            * value
            / Decimal("100")
        )

    elif coupon_type == "flat":

        discount = value

    else:
        raise HTTPException(
            status_code=400,
            detail="Invalid coupon type",
        )

    if coupon.max_discount is not None:
        discount = min(
            discount,
            to_decimal(coupon.max_discount),
        )

    discount = min(
        discount,
        booking_amount,
    )

    return money(
        max(discount, Decimal("0"))
    )


# ============================================================
# CREATE COUPON
# ============================================================

async def add_coupon_service(
    db: AsyncSession,
    coupon_data: CouponCreate,
):

    try:
        code = coupon_data.code.strip().upper()

        if not code:
            raise HTTPException(
                status_code=400,
                detail="Coupon code is required",
            )

        existing = await db.scalar(
            select(CouponModel).where(
                func.upper(CouponModel.code) == code
            )
        )

        if existing:
            raise HTTPException(
                status_code=409,
                detail="Coupon code already exists",
            )

        data = coupon_data.model_dump()
        data["code"] = code

        coupon = CouponModel(**data)

        db.add(coupon)

        await db.commit()
        await db.refresh(coupon)

        return coupon

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# DELETE COUPON - SOFT DELETE
# ============================================================

async def delete_coupon_service(
    db: AsyncSession,
    coupon_id: int,
):

    try:
        coupon = await db.scalar(
            select(CouponModel).where(
                CouponModel.id == coupon_id,
                CouponModel.is_active.is_(True),
            )
        )

        if coupon is None:
            raise HTTPException(
                status_code=404,
                detail="Active coupon not found",
            )

        coupon.is_active = False

        await db.commit()
        await db.refresh(coupon)

        return coupon

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ALL COUPONS
# ============================================================

async def get_all_coupons_service(
    db: AsyncSession,
    page: int = 1,
    limit: int = 50,
):

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be at least 1",
        )

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 100",
        )

    offset = (page - 1) * limit

    result = await db.scalars(
        select(CouponModel)
        .order_by(CouponModel.created_at.desc())
        .offset(offset)
        .limit(limit)
    )

    coupons = result.all()

    total = await db.scalar(
        select(func.count())
        .select_from(CouponModel)
    )

    total = total or 0

    return {
        "coupons": coupons,
        "pagination": {
            "total": total,
            "page": page,
            "limit": limit,
            "totalPages": (
                (total + limit - 1) // limit
            ),
        },
    }


# ============================================================
# APPLY COUPON
# ============================================================

async def apply_coupon_service(
    db: AsyncSession,
    user_id: int,
    coupon_details: CouponApply,
) -> ApplyCouponResponse:

    code = coupon_details.code.strip().upper()

    coupon = await db.scalar(
        select(CouponModel).where(
            func.upper(CouponModel.code) == code,
        )
    )

    if coupon is None:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired coupon",
        )

    validate_coupon_dates(coupon)

    usage_count = await db.scalar(
        select(func.count())
        .select_from(CouponUsageModel)
        .where(
            CouponUsageModel.coupon_id == coupon.id,
            CouponUsageModel.user_id == user_id,
        )
    )

    usage_count = usage_count or 0

    if usage_count >= coupon.user_limit:
        raise HTTPException(
            status_code=400,
            detail="Coupon usage limit exceeded for this user",
        )

    booking_amount = to_decimal(
        coupon_details.booking_amount
    )

    if booking_amount < to_decimal(
        coupon.min_booking_amount
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                f"Minimum booking amount should be "
                f"{coupon.min_booking_amount}"
            ),
        )

    discount = calculate_discount(
        coupon,
        booking_amount,
    )

    final_amount = money(
        booking_amount - discount
    )

    return ApplyCouponResponse(
        coupon_id=coupon.id,
        code=coupon.code,
        type=get_enum_value(coupon.type),
        value=to_decimal(coupon.value),
        discount_amount=discount,
        booking_amount=money(booking_amount),
        final_amount=final_amount,
    )


# ============================================================
# CALCULATE HOTEL PRICE
# ============================================================

async def calculate_price_service(
    db: AsyncSession,
    input_data: PriceRequest,
) -> CalculatePricing:

    # --------------------------------------------------------
    # GET HOTEL
    # --------------------------------------------------------

    hotel = await db.scalar(
        select(Hotel).where(
            Hotel.id == input_data.hotel_id,
            Hotel.is_active.is_(True),
        )
    )

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found",
        )

    # --------------------------------------------------------
    # GET ROOM
    # --------------------------------------------------------

    room = await db.scalar(
        select(Room).where(
            Room.id == input_data.room_id,
            Room.hotel_id == input_data.hotel_id,
            Room.deleted_at.is_(None),
        )
    )

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found in this hotel",
        )

    room_status = str(
        get_enum_value(room.status)
    ).lower()

    if room_status != "available":
        raise HTTPException(
            status_code=400,
            detail="Room is not available",
        )

    # --------------------------------------------------------
    # VALIDATE DATES
    # --------------------------------------------------------

    check_in = input_data.check_in
    check_out = input_data.check_out

    if check_in.date() < date.today():
        raise HTTPException(
            status_code=400,
            detail="Check-in date cannot be in the past",
        )

    if check_out <= check_in:
        raise HTTPException(
            status_code=400,
            detail="Check-out must be after check-in",
        )

    total_nights = get_nights(
        check_in.date(),
        check_out.date(),
    )

    if total_nights <= 0:
        raise HTTPException(
            status_code=400,
            detail="Invalid booking dates",
        )

    # --------------------------------------------------------
    # BASE AMOUNT
    # --------------------------------------------------------

    price_per_night = to_decimal(
        room.price_per_night
    )

    base_amount = money(
        price_per_night * Decimal(total_nights)
    )

    # --------------------------------------------------------
    # GST
    # --------------------------------------------------------

    gst_percentage = to_decimal(
        settings.GST_PER
    )

    gst_rate = (
        gst_percentage / Decimal("100")
    )

    tax_amount = money(
        base_amount * gst_rate
    )

    # --------------------------------------------------------
    # COUPON
    # --------------------------------------------------------

    discount_amount = Decimal("0.00")

    if input_data.coupon_code:

        code = input_data.coupon_code.strip().upper()

        coupon = await db.scalar(
            select(CouponModel).where(
                func.upper(CouponModel.code) == code,
            )
        )

        if coupon is None:
            raise HTTPException(
                status_code=400,
                detail="Invalid or expired coupon",
            )

        validate_coupon_dates(coupon)

        if base_amount < to_decimal(
            coupon.min_booking_amount
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Minimum booking amount should be "
                    f"{coupon.min_booking_amount}"
                ),
            )

        discount_amount = calculate_discount(
            coupon,
            base_amount,
        )

    # --------------------------------------------------------
    # FINAL AMOUNT
    # --------------------------------------------------------

    total_amount = money(
        base_amount
        + tax_amount
        - discount_amount
    )

    return CalculatePricing(
        total_nights=total_nights,
        price_per_night=price_per_night,
        base_amount=base_amount,
        tax_amount=tax_amount,
        discount_amount=discount_amount,
        total_amount=max(
            total_amount,
            Decimal("0.00"),
        ),
    )
