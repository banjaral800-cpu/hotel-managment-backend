
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import re
from typing import Any, Optional
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.module.admin.adminschema import (
    CreateAdminHotelInput,
    CreateAdminRoomInput,
)

from app.shared.models.authmodel import User
from app.shared.models.kycmodel import KycDocument
from app.shared.models.hotelbookingmodel import Booking, BookingStatus
from app.shared.models.hotelvendor import Vendors, VendorStatus
from app.shared.models.transcationmodel import (
    Transaction,
    TransactionStatus,
    TransactionType,
)

from app.module.hotel.hotelservice import add_image_rows, hotel_image_rows, room_image_rows
from app.shared.models.hotelmodel import Hotel
from app.shared.models.roommodel import Room
from app.shared.utlis.notifications import add_customer_notification


# ============================================================
# COMMON HELPERS
# ============================================================

def get_enum_value(value):
    return value.value if hasattr(value, "value") else value


def get_pagination(page: int = 1, limit: int = 20):
    page = max(int(page or 1), 1)
    limit = min(max(int(limit or 20), 1), 100)

    skip = (page - 1) * limit

    return page, limit, skip


# ============================================================
# ADMIN ANALYTICS
# ============================================================

def calculate_admin_analytics(
    bookings: list[Any],
) -> dict[str, Any]:

    total_revenue = Decimal("0")
    completed_bookings = 0

    for booking in bookings:

        if isinstance(booking, dict):
            amount = booking.get("total_amount")
            booking_status = booking.get("status")
        else:
            amount = booking.total_amount
            booking_status = booking.status

        total_revenue += Decimal(str(amount or "0"))

        if str(get_enum_value(booking_status)).lower() == "completed":
            completed_bookings += 1

    platform_commission = (
        total_revenue * Decimal("0.12")
    ).quantize(Decimal("1"), rounding=ROUND_HALF_UP)

    average_booking_value = (
        total_revenue / Decimal(len(bookings))
        if bookings else Decimal("0")
    ).quantize(Decimal("1"), rounding=ROUND_HALF_UP)

    return {
        "total_revenue": int(
            total_revenue.quantize(
                Decimal("1"),
                rounding=ROUND_HALF_UP,
            )
        ),
        "platform_commission": int(platform_commission),
        "average_booking_value": int(average_booking_value),
        "completed_bookings": completed_bookings,
        "total_bookings": len(bookings),
        "currency": "INR",
    }


# ============================================================
# GET ALL USERS
# ============================================================

async def get_users_history_service(
    db: AsyncSession,
    page: int = 1,
    limit: int = 20,
) -> dict[str, Any]:

    page, limit, skip = get_pagination(page, limit)

    users_result = await db.execute(
        select(User)
        .where(User.deleted_at.is_(None))
        .order_by(User.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    users = users_result.scalars().all()

    total_result = await db.execute(
        select(func.count(User.id))
        .where(User.deleted_at.is_(None))
    )

    total_users = total_result.scalar() or 0

    total_pages = (
        (total_users + limit - 1) // limit
        if total_users else 0
    )

    return {
        "totalPages": total_pages,
        "totalUsers": total_users,
        "page": page,
        "users": users,
        "limit": limit,
    }


# ============================================================
# GET USER BY ID
# ============================================================

async def get_user_history_service(
    db: AsyncSession,
    user_id: int,
):

    result = await db.execute(
        select(User)
        .options(
            selectinload(User.kyc_documents),
        )
        .where(
            User.id == user_id,
            User.deleted_at.is_(None),
        )
    )

    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    return user


# ============================================================
# UPDATE USER
# ============================================================

async def update_user_history_service(
    db: AsyncSession,
    user_id: int,
    user_data,
):

    result = await db.execute(
        select(User).where(
            User.id == user_id,
            User.deleted_at.is_(None),
        )
    )

    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    update_data = user_data.model_dump(
        exclude_unset=True,
        exclude_none=True,
    )

    allowed_statuses = {
        "active",
        "inactive",
        "blocked",
    }

    allowed_kyc_statuses = {
        "pending",
        "approved",
        "rejected",
    }

    if "status" in update_data:

        value = get_enum_value(update_data["status"])

        if value not in allowed_statuses:
            raise HTTPException(
                status_code=422,
                detail="Invalid user status",
            )

        update_data["status"] = value

    if "kyc_status" in update_data:

        value = get_enum_value(update_data["kyc_status"])

        if value not in allowed_kyc_statuses:
            raise HTTPException(
                status_code=422,
                detail="Invalid KYC status",
            )

        update_data["kyc_status"] = value

    allowed_fields = {
        "name",
        "email",
        "mobile",
        "status",
        "kyc_status",
    }

    for field, value in update_data.items():

        if field in allowed_fields:
            setattr(user, field, value)

    try:
        await db.commit()
        await db.refresh(user)

        return user

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ALL PENDING KYC
# ============================================================

async def get_all_kyc_pending_service(
    db: AsyncSession,
    page: int = 1,
    limit: int = 20,
) -> dict[str, Any]:

    page, limit, skip = get_pagination(page, limit)

    result = await db.execute(
        select(KycDocument)
        .options(
            selectinload(KycDocument.user),
            selectinload(KycDocument.vendor).selectinload(
                Vendors.user
            ),
        )
        .where(KycDocument.status == "pending")
        .order_by(KycDocument.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    kyc_documents = result.scalars().all()

    total_result = await db.execute(
        select(func.count(KycDocument.id))
        .where(KycDocument.status == "pending")
    )

    total_pending = total_result.scalar() or 0

    total_pages = (
        (total_pending + limit - 1) // limit
        if total_pending else 0
    )

    return {
        "totalPages": total_pages,
        "totalPendingKyc": total_pending,
        "page": page,
        "kyc": kyc_documents,
        "limit": limit,
    }


# ============================================================
# APPROVE KYC
# ============================================================

async def approve_kyc_service(
    db: AsyncSession,
    kyc_id: int,
    reviewed_by: int | None,
):

    result = await db.execute(
        select(KycDocument).where(
            KycDocument.id == kyc_id
        )
    )

    kyc = result.scalar_one_or_none()

    if kyc is None:
        raise HTTPException(
            status_code=404,
            detail="KYC not found",
        )

    if get_enum_value(kyc.status) == "approved":
        raise HTTPException(
            status_code=400,
            detail="KYC is already approved",
        )

    try:
        reviewed_at = datetime.now(timezone.utc).replace(tzinfo=None)
        kyc.status = "approved"
        kyc.reviewed_at = reviewed_at
        kyc.reviewed_by = reviewed_by

        await db.commit()
        await db.refresh(kyc)
        return kyc

    except Exception:
        await db.rollback()
        raise


# ============================================================
# REJECT KYC
# ============================================================

async def reject_kyc_service(
    db: AsyncSession,
    kyc_id: int,
    rejection_reason: Optional[str] = None,
    reviewed_by: Optional[int] = None,
):

    result = await db.execute(
        select(KycDocument).where(
            KycDocument.id == kyc_id
        )
    )

    kyc = result.scalar_one_or_none()

    if kyc is None:
        raise HTTPException(
            status_code=404,
            detail="KYC not found",
        )

    if get_enum_value(kyc.status) == "rejected":
        raise HTTPException(
            status_code=400,
            detail="KYC is already rejected",
        )

    kyc.status = "rejected"

    if hasattr(kyc, "reviewed_at"):
        kyc.reviewed_at = datetime.now(timezone.utc).replace(
            tzinfo=None
        )

    if hasattr(kyc, "reviewed_by"):
        kyc.reviewed_by = reviewed_by

    if hasattr(kyc, "rejection_reason"):
        kyc.rejection_reason = rejection_reason

    try:
        await db.commit()
        await db.refresh(kyc)
        return kyc

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ALL HOTEL BOOKINGS
# ============================================================

async def get_all_bookings_service(
    db: AsyncSession,
    page: int = 1,
    limit: int = 20,
) -> dict[str, Any]:

    page, limit, skip = get_pagination(page, limit)

    result = await db.execute(
        select(Booking)
        .options(
            selectinload(Booking.user),
            selectinload(Booking.hotel),
            selectinload(Booking.room),
        )
        .order_by(Booking.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    bookings = result.scalars().unique().all()

    total_result = await db.execute(
        select(func.count(Booking.id))
    )

    total_bookings = total_result.scalar() or 0

    total_pages = (
        (total_bookings + limit - 1) // limit
        if total_bookings else 0
    )

    return {
        "totalPages": total_pages,
        "totalBookings": total_bookings,
        "page": page,
        "bookings": bookings,
        "limit": limit,
    }


# ============================================================
# GET ALL HOTELS
# ============================================================

async def get_admin_hotels_service(
    db: AsyncSession,
):

    result = await db.execute(
        select(Hotel)
        .options(
            selectinload(Hotel.vendor).selectinload(
                Vendors.user
            ),
            selectinload(Hotel.hotel_images),
            selectinload(Hotel.rooms),
        )
        .order_by(Hotel.created_at.desc())
    )

    return result.scalars().unique().all()


# ============================================================
# GET HOTEL BY ID
# ============================================================

async def get_admin_hotel_by_id_service(
    db: AsyncSession,
    hotel_id: int,
):

    result = await db.execute(
        select(Hotel)
        .options(
            selectinload(Hotel.vendor).selectinload(
                Vendors.user
            ),
            selectinload(Hotel.hotel_images),
        )
        .where(Hotel.id == hotel_id)
    )

    hotel = result.scalar_one_or_none()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found",
        )

    return hotel


# ============================================================
# GET ALL ROOMS
# ============================================================

async def get_admin_rooms_service(
    db: AsyncSession,
    hotel_id: Optional[int] = None,
):

    query = select(Room).options(
        selectinload(Room.hotel),
        selectinload(Room.room_images),
    )

    if hotel_id is not None:
        query = query.where(
            Room.hotel_id == hotel_id
        )

    result = await db.execute(
        query.order_by(Room.created_at.desc())
    )

    return result.scalars().unique().all()


# ============================================================
# CREATE HOTEL BY ADMIN
# ============================================================

async def create_admin_hotel_service(
    db: AsyncSession,
    hotel_data: CreateAdminHotelInput,
    commit: bool = True,
):

    vendor = await db.get(
        Vendors,
        hotel_data.vendor_id,
    )

    if (
        vendor is None
        or get_enum_value(vendor.status) != "approved"
    ):
        raise HTTPException(
            status_code=422,
            detail="Choose an approved vendor",
        )

    vendor_user = await db.get(User, vendor.user_id)
    contact_number = hotel_data.contact_mobile or (vendor_user.mobile if vendor_user else None)
    if not contact_number:
        raise HTTPException(
            status_code=422,
            detail="A contact mobile number is required to create a hotel",
        )

    slug_base = re.sub(r"[^a-z0-9]+", "-", hotel_data.name.strip().lower()).strip("-") or "hotel"
    hotel = Hotel(
        vendor_id=hotel_data.vendor_id,
        name=hotel_data.name.strip(),
        slug=f"{slug_base}-{uuid4().hex[:8]}",
        description=hotel_data.description,
        city_id=hotel_data.city_id,
        location_id=hotel_data.location_id,
        address=hotel_data.address,
        contact_number=contact_number,
        email=hotel_data.contact_email or (vendor_user.email if vendor_user else None),
        is_active=len(hotel_data.images) >= 4,
    )

    try:
        db.add(hotel)
        await db.flush()
        add_image_rows(db, hotel_image_rows(hotel.id, hotel_data.images))
        if not commit:
            return hotel
        await db.commit()

        result = await db.execute(
            select(Hotel)
            .options(selectinload(Hotel.hotel_images))
            .where(Hotel.id == hotel.id)
        )
        return result.scalar_one()

    except Exception:
        await db.rollback()
        raise


# ============================================================
# CREATE ROOM BY ADMIN
# ============================================================

async def create_admin_room_service(
    db: AsyncSession,
    room_data: CreateAdminRoomInput,
):

    hotel = await db.get(
        Hotel,
        room_data.hotel_id,
    )

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found",
        )

    room = Room(
        hotel_id=room_data.hotel_id,
        name=room_data.room_name,
        room_number=room_data.room_number,
        room_type=room_data.room_type,
        bed_type=room_data.bed_type,
        description=room_data.description,
        capacity=room_data.capacity,
        total_rooms=room_data.total_rooms,
        total_beds=1,
        price_per_night=room_data.price_per_night,
        amenities=room_data.amenities,
    )

    try:
        db.add(room)
        await db.flush()
        add_image_rows(db, room_image_rows(room.id, room_data.images))
        await db.commit()

        result = await db.execute(
            select(Room)
            .options(selectinload(Room.room_images))
            .where(Room.id == room.id)
        )
        return result.scalar_one()

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ALL VENDORS
# ============================================================

async def get_admin_vendors_service(
    db: AsyncSession,
):

    result = await db.execute(
        select(Vendors)
        .options(
            selectinload(Vendors.user).selectinload(User.kyc_documents),
        )
        .where(Vendors.deleted_at.is_(None))
        .order_by(Vendors.created_at.desc())
    )

    return result.scalars().unique().all()


async def get_admin_vendor_details_service(
    db: AsyncSession,
    vendor_id: int,
) -> Vendors:
    result = await db.execute(
        select(Vendors)
        .options(
            selectinload(Vendors.user).selectinload(User.kyc_documents),
            selectinload(Vendors.hotels).selectinload(Hotel.city),
            selectinload(Vendors.hotels).selectinload(Hotel.rooms),
        )
        .where(
            Vendors.id == vendor_id,
            Vendors.deleted_at.is_(None),
        )
    )
    vendor = result.scalar_one_or_none()
    if vendor is None:
        raise HTTPException(
            status_code=404,
            detail="Hotelier not found",
        )
    return vendor


async def get_vendor_monthly_revenue_service(
    db: AsyncSession,
    vendor_id: int,
    year: int,
    month: int,
) -> dict[str, Any]:
    vendor_exists = await db.scalar(
        select(Vendors.id).where(
            Vendors.id == vendor_id,
            Vendors.deleted_at.is_(None),
        )
    )
    if vendor_exists is None:
        raise HTTPException(
            status_code=404,
            detail="Hotelier not found",
        )

    start_date = datetime(year, month, 1, tzinfo=timezone.utc)
    if month == 12:
        end_date = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
    else:
        end_date = datetime(year, month + 1, 1, tzinfo=timezone.utc)

    selected_month = (
        (Transaction.created_at >= start_date)
        & (Transaction.created_at < end_date)
    )
    result = await db.execute(
        select(
            func.coalesce(func.sum(Transaction.amount), Decimal("0.00")),
            func.count(func.distinct(Transaction.booking_id)),
            func.coalesce(
                func.sum(
                    case(
                        (selected_month, Transaction.amount),
                        else_=Decimal("0.00"),
                    )
                ),
                Decimal("0.00"),
            ),
            func.count(
                func.distinct(
                    case(
                        (selected_month, Transaction.booking_id),
                        else_=None,
                    )
                )
            ),
        )
        .join(Booking, Booking.id == Transaction.booking_id)
        .join(Hotel, Hotel.id == Booking.hotel_id)
        .where(
            Hotel.vendor_id == vendor_id,
            Transaction.type == TransactionType.payment,
            Transaction.status == TransactionStatus.paid,
        )
    )
    (
        total_revenue,
        total_paid_bookings,
        monthly_revenue,
        monthly_paid_bookings,
    ) = result.one()

    return {
        "vendor_id": vendor_id,
        "year": year,
        "month": month,
        "total_revenue": str(total_revenue),
        "total_paid_bookings": total_paid_bookings,
        "monthly_revenue": str(monthly_revenue),
        "monthly_paid_bookings": monthly_paid_bookings,
        "currency": "INR",
    }


# ============================================================
# APPROVE / REJECT VENDOR
# ============================================================

async def update_vendor_status_service(
    db: AsyncSession,
    vendor_id: int,
    approved: bool,
    admin_id: Optional[int] = None,
    rejection_reason: Optional[str] = None,
):

    vendor = await db.get(
        Vendors,
        vendor_id,
    )

    if vendor is None or vendor.deleted_at is not None:
        raise HTTPException(
            status_code=404,
            detail="Vendor application not found",
        )

    if approved:
        approved_document_count = await db.scalar(
            select(func.count(KycDocument.id)).where(
                KycDocument.vendor_id == vendor_id,
                KycDocument.status == "approved",
            )
        )
        if not approved_document_count:
            raise HTTPException(
                status_code=422,
                detail="Approve the vendor's ID proof before activating the vendor",
            )

    vendor.status = (
        VendorStatus.APPROVED
        if approved
        else VendorStatus.REJECTED
    )
    vendor.rejection_reason = None if approved else rejection_reason

    vendor.approved_by = admin_id if approved else None

    vendor.approved_at = (
        datetime.now(timezone.utc).replace(tzinfo=None)
        if approved else None
    )

    try:
        await db.commit()
        await db.refresh(vendor)

        return vendor

    except Exception:
        await db.rollback()
        raise


# ============================================================
# UPDATE HOTEL BOOKING STATUS
# ============================================================

async def update_admin_booking_status_service(
    db: AsyncSession,
    booking_id: str,
    status_value,
):

    query = (
        select(Booking)
        .options(
            selectinload(Booking.user),
            selectinload(Booking.hotel),
            selectinload(Booking.room),
        )
    )

    if booking_id.isdigit():

        query = query.where(
            (Booking.booking_number == booking_id)
            | (Booking.id == int(booking_id))
        )

    else:
        query = query.where(
            Booking.booking_number == booking_id
        )

    result = await db.execute(query)

    booking = result.scalar_one_or_none()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found",
        )

    booking.status = get_enum_value(status_value)
    status_label = str(get_enum_value(status_value)).replace("_", " ").title()
    add_customer_notification(
        db=db,
        user_id=booking.user_id,
        notification_type="booking_status_updated",
        title="Booking status updated",
        message=f"Your booking {booking.booking_number} is now {status_label}.",
        booking_id=booking.id,
    )

    try:
        await db.commit()
        await db.refresh(booking)

        return booking

    except Exception:
        await db.rollback()
        raise


async def update_admin_check_in_verification_service(
    db: AsyncSession,
    booking_id: str,
    decision: str,
):
    if decision not in {"verified", "rejected"}:
        raise HTTPException(
            status_code=422,
            detail="Decision must be verified or rejected",
        )

    query = select(Booking)
    if booking_id.isdigit():
        query = query.where(
            (Booking.booking_number == booking_id)
            | (Booking.id == int(booking_id))
        )
    else:
        query = query.where(Booking.booking_number == booking_id)

    booking = (
        await db.execute(query.with_for_update())
    ).scalar_one_or_none()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found",
        )

    if booking.check_in_verification_status != "pending_admin":
        raise HTTPException(
            status_code=409,
            detail="There is no pending check-in verification for this booking",
        )

    if get_enum_value(booking.status) not in {
        BookingStatus.PENDING.value,
        BookingStatus.CONFIRMED.value,
    }:
        raise HTTPException(
            status_code=409,
            detail="Booking status no longer allows check-in verification",
        )

    try:
        booking.check_in_verification_status = decision
        if decision == "verified":
            booking.status = BookingStatus.CHECKED_IN

        message = (
            f"Admin verified check-in for booking {booking.booking_number}."
            if decision == "verified"
            else f"Admin rejected check-in for booking {booking.booking_number}. Contact the hotel for details."
        )
        add_customer_notification(
            db=db,
            user_id=booking.user_id,
            notification_type=f"check_in_{decision}",
            title=f"Check-in {decision}",
            message=message,
            booking_id=booking.id,
        )

        await db.commit()
        await db.refresh(booking)
        return booking
    except Exception:
        await db.rollback()
        raise
