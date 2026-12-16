
from datetime import date, datetime, time, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.module.booking.bookingschema import (
    BookingStatus,
    CreateBookingInput,
    CancelBooking,
)

from app.shared.models.hotelbookingmodel import Booking
from app.shared.models.couponusagesmodel import CouponUsage
from app.shared.models.roommodel import Room
from app.shared.models.hotelmodel import Hotel
from app.shared.utlis.notifications import add_customer_notification

from app.config.env import settings
from app.shared.utlis.utlis import generate_booking_number


# ============================================================
# HELPERS
# ============================================================

def calculate_total_nights(
    check_in: date,
    check_out: date,
) -> int:
    return (check_out - check_in).days


def money(value) -> Decimal:
    return Decimal(str(value)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def get_enum_value(value):
    return getattr(value, "value", value)


ACTIVE_BOOKING_STATUSES = [
    BookingStatus.PENDING,
    BookingStatus.CONFIRMED,
    BookingStatus.CHECKED_IN,
]


# ============================================================
# CREATE BOOKING
# ============================================================

async def create_new_booking_service(
    db: AsyncSession,
    booking_data: CreateBookingInput,
    user_id: int,
):
    try:
        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="User authentication required",
            )

        # Validate dates
        check_in = booking_data.check_in
        check_out = booking_data.check_out

        today = date.today()

        if check_in < today:
            raise HTTPException(
                status_code=400,
                detail="Check-in date cannot be in the past",
            )

        if check_out <= check_in:
            raise HTTPException(
                status_code=400,
                detail="Check-out must be after check-in",
            )

        total_nights = calculate_total_nights(
            check_in,
            check_out,
        )

        # ----------------------------------------------------
        # GET HOTEL
        # ----------------------------------------------------

        hotel = await db.scalar(
            select(Hotel).where(
                Hotel.id == booking_data.hotel_id,
                Hotel.is_active.is_(True),
            )
        )

        if hotel is None:
            raise HTTPException(
                status_code=404,
                detail="Hotel not found",
            )

        # ----------------------------------------------------
        # GET ROOM
        # ----------------------------------------------------

        room = await db.scalar(
            select(Room).where(
                Room.id == booking_data.room_id,
                Room.hotel_id == booking_data.hotel_id,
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

        # ----------------------------------------------------
        # GUEST CAPACITY
        # ----------------------------------------------------

        total_guests = (
            booking_data.adults
            + booking_data.children
        )

        if total_guests > room.capacity:
            raise HTTPException(
                status_code=400,
                detail=f"Room capacity is {room.capacity} guests",
            )

        if booking_data.total_rooms != 1:
            raise HTTPException(
                status_code=400,
                detail="This booking endpoint currently supports one room per booking",
            )

        # ----------------------------------------------------
        # CHECK BOOKING CONFLICT
        # ----------------------------------------------------

        conflict = await db.scalar(
            select(Booking.id).where(
                Booking.room_id == room.id,
                Booking.status.in_(ACTIVE_BOOKING_STATUSES),
                Booking.check_in < check_out,
                Booking.check_out > check_in,
            ).limit(1)
        )

        if conflict:
            raise HTTPException(
                status_code=409,
                detail="Room is already booked for selected dates",
            )

        # ----------------------------------------------------
        # PRICE CALCULATION
        # ----------------------------------------------------

        price_per_night = money(room.price_per_night)

        base_amount = money(
            price_per_night * Decimal(total_nights)
        )

        discount_amount = Decimal("0.00")
        tax_amount = Decimal("0.00")

        gst_percentage = Decimal(
            str(settings.GST_PER)
        )

        tax_amount = money(
            base_amount
            * gst_percentage
            / Decimal("100")
        )

        total_amount = money(
            base_amount + tax_amount
        )

        # ----------------------------------------------------
        # COUPON
        # ----------------------------------------------------

        if booking_data.coupon_id:
            from app.shared.models.couponmodel import Coupon

            coupon = await db.scalar(
                select(Coupon).where(
                    Coupon.id == booking_data.coupon_id,
                    Coupon.is_active.is_(True),
                )
            )

            if coupon is None:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid coupon",
                )

            now = datetime.now(timezone.utc)
            valid_until = coupon.valid_until

            if valid_until.tzinfo is None:
                now = now.replace(tzinfo=None)

            if valid_until < now:
                raise HTTPException(
                    status_code=400,
                    detail="Coupon has expired",
                )

            coupon_type = str(
                get_enum_value(coupon.type)
            ).lower()

            coupon_value = Decimal(str(coupon.value))

            if coupon_type == "percentage":
                discount_amount = money(
                    base_amount
                    * coupon_value
                    / Decimal("100")
                )

            elif coupon_type == "flat":
                discount_amount = money(coupon_value)

            else:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid coupon type",
                )

            if base_amount < Decimal(str(coupon.min_booking_amount)):
                raise HTTPException(
                    status_code=400,
                    detail="Booking amount is below the coupon minimum",
                )
            if coupon.max_discount is not None:
                discount_amount = min(discount_amount, Decimal(str(coupon.max_discount)))
            discount_amount = min(discount_amount, base_amount)

            total_amount = money(base_amount + tax_amount - discount_amount)

        # ----------------------------------------------------
        # CREATE BOOKING
        # ----------------------------------------------------

        booking_number = generate_booking_number()

        if not booking_number:
            raise HTTPException(
                status_code=500,
                detail="Unable to generate booking number",
            )

        booking = Booking(
            booking_number=booking_number,
            user_id=user_id,
            hotel_id=booking_data.hotel_id,
            room_id=booking_data.room_id,
            check_in=datetime.combine(check_in, time.min),
            check_out=datetime.combine(check_out, time.min),
            total_nights=total_nights,
            adults=booking_data.adults,
            children=booking_data.children,
            base_amount=base_amount,
            discount_amount=discount_amount,
            tax_amount=tax_amount,
            total_amount=total_amount,
            status=BookingStatus.PENDING,
            special_requests=booking_data.special_requests,
        )

        db.add(booking)
        await db.flush()
        if booking_data.coupon_id:
            db.add(
                CouponUsage(
                    coupon_id=booking_data.coupon_id,
                    user_id=user_id,
                    booking_id=booking.id,
                    discount_applied=discount_amount,
                )
            )

        add_customer_notification(
            db=db,
            user_id=user_id,
            notification_type="booking_created",
            title="Booking request received",
            message=f"Your booking {booking.booking_number} has been received and is pending confirmation.",
            booking_id=booking.id,
        )

        await db.commit()
        await db.refresh(booking)

        return booking

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET BOOKING DETAILS
# ============================================================

async def get_booking_details_service(
    db: AsyncSession,
    booking_id: int,
):
    if not booking_id:
        raise HTTPException(
            status_code=400,
            detail="Booking ID is required",
        )

    booking = await db.scalar(
        select(Booking)
        .options(
            selectinload(Booking.room),
            selectinload(Booking.hotel).selectinload(Hotel.city),
            selectinload(Booking.user),
        )
        .where(
            Booking.id == booking_id,
        )
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found",
        )

    return booking


# ============================================================
# GET USER BOOKINGS
# ============================================================

async def get_user_bookings_service(
    db: AsyncSession,
    user_id: int,
):
    result = await db.execute(
        select(Booking)
        .options(
            selectinload(Booking.room),
            selectinload(Booking.hotel).selectinload(Hotel.city),
            selectinload(Booking.user),
        )
        .where(
            Booking.user_id == user_id,
        )
        .order_by(Booking.created_at.desc())
    )

    return result.scalars().all()


# ============================================================
# CANCEL BOOKING
# ============================================================

async def cancel_booking_service(
    db: AsyncSession,
    booking_id: int,
    user_id: int,
    cancel_data: CancelBooking,
):
    try:
        booking = await db.scalar(
            select(Booking).where(
                Booking.id == booking_id,
                Booking.user_id == user_id,
            )
        )

        if booking is None:
            raise HTTPException(
                status_code=404,
                detail="Booking not found",
            )

        current_status = get_enum_value(booking.status)

        if current_status in (
            BookingStatus.CANCELLED.value,
            BookingStatus.CHECKED_OUT.value,
            BookingStatus.COMPLETED.value,
        ):
            raise HTTPException(
                status_code=400,
                detail="This booking cannot be cancelled",
            )

        if booking.check_in <= date.today():
            raise HTTPException(
                status_code=400,
                detail="Booking cannot be cancelled on or after check-in date",
            )

        booking.status = BookingStatus.CANCELLED
        booking.cancellation_reason = (
            cancel_data.cancellation_reason
        )
        booking.cancelled_at = datetime.now(timezone.utc)

        add_customer_notification(
            db=db,
            user_id=user_id,
            notification_type="booking_cancelled",
            title="Booking cancelled",
            message=f"Your booking {booking.booking_number} was cancelled.",
            booking_id=booking.id,
        )

        await db.commit()
        await db.refresh(booking)

        return booking

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# EXTEND BOOKING
# ============================================================

async def extend_booking_service(
    db: AsyncSession,
    user_id: int,
    booking_id: int,
    new_date: date,
):
    try:
        booking = await db.scalar(
            select(Booking)
            .options(
                selectinload(Booking.room),
            )
            .where(
                Booking.id == booking_id,
                Booking.user_id == user_id,
                Booking.status.in_([
                    BookingStatus.PENDING,
                    BookingStatus.CONFIRMED,
                ]),
            )
        )

        if booking is None:
            raise HTTPException(
                status_code=404,
                detail="Booking not found",
            )

        if new_date <= booking.check_out:
            raise HTTPException(
                status_code=400,
                detail="New check-out date must be after current check-out",
            )

        conflict = await db.scalar(
            select(Booking.id).where(
                Booking.room_id == booking.room_id,
                Booking.id != booking.id,
                Booking.status.in_(ACTIVE_BOOKING_STATUSES),
                Booking.check_in < new_date,
                Booking.check_out > booking.check_out,
            ).limit(1)
        )

        if conflict:
            raise HTTPException(
                status_code=409,
                detail="Room is already booked during extension period",
            )

        room = booking.room

        if room is None:
            raise HTTPException(
                status_code=404,
                detail="Room not found",
            )

        total_nights = calculate_total_nights(
            booking.check_in,
            new_date,
        )

        base_amount = money(
            Decimal(str(room.price_per_night))
            * Decimal(total_nights)
        )

        gst_percentage = Decimal(
            str(settings.GST_PER)
        )

        tax_amount = money(
            base_amount
            * gst_percentage
            / Decimal("100")
        )

        discount_amount = money(
            booking.discount_amount or 0
        )

        total_amount = money(
            base_amount + tax_amount - discount_amount
        )

        booking.check_out = new_date
        booking.base_amount = base_amount
        booking.tax_amount = tax_amount
        booking.total_amount = max(
            total_amount,
            Decimal("0.00"),
        )

        add_customer_notification(
            db=db,
            user_id=user_id,
            notification_type="booking_extended",
            title="Booking dates updated",
            message=f"Your booking {booking.booking_number} now checks out on {new_date.isoformat()}.",
            booking_id=booking.id,
        )

        await db.commit()
        await db.refresh(booking)

        return booking

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise
