
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config.env import settings
from app.module.vendor.vendorschema import CreateVendorInput

from app.shared.models.authmodel import User, UserRole
from app.shared.models.hotelvendor import Vendors, VendorStatus
from app.shared.models.hotelmodel import Hotel
from app.shared.models.roommodel import Room
from app.shared.models.hotelbookingmodel import Booking, BookingStatus

from app.shared.models.kycmodel import (
    KycDocument,
    KYCReviewStatus,
    KYCDocumentType,
)
from app.shared.utlis.notifications import add_customer_notification


# ============================================================
# COMMON HELPERS
# ============================================================

def get_enum_value(value):
    return getattr(value, "value", value)


def get_booking_status_enum():
    """Get the actual status Enum configured on the Booking model."""
    status_column = getattr(Booking, "status", None)

    if status_column is None:
        raise RuntimeError("Booking model must have a status column")

    return status_column.property.columns[0].type.enum_class


def get_booking_status(value: str):
    """Find a booking status Enum member by its stored value."""
    enum_class = get_booking_status_enum()

    for item in enum_class:
        if item.value == value:
            return item

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail=f"Booking status '{value}' is not supported",
    )


def booking_loading_options():
    """Load room and hotel without triggering async lazy-loading."""
    options = [
        selectinload(Booking.room).selectinload(Room.hotel),
    ]

    if hasattr(Booking, "user"):
        options.append(selectinload(Booking.user))

    return options


def hotel_not_deleted_condition():
    if hasattr(Hotel, "deleted_at"):
        return Hotel.deleted_at.is_(None)

    return None


# ============================================================
# CREATE VENDOR APPLICATION
# ============================================================

async def create_new_vendor_service(
    db: AsyncSession,
    user_id: int,
    vendor_input: CreateVendorInput,
):
    if not user_id:
        raise HTTPException(
            status_code=400,
            detail="User ID is required to create a vendor",
        )

    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Authenticated user not found",
        )

    business_name = (
        (vendor_input.business_name or "").strip()
        or (user.name if user else "").strip()
        or f"Vendor {user_id}"
    )
    gst_number = (vendor_input.gst_number or "").strip().upper() or None

    try:
        existing_vendor = await db.scalar(
            select(Vendors).where(Vendors.user_id == user_id)
        )

        if existing_vendor:
            if gst_number:
                gst_owner = await db.scalar(
                    select(Vendors).where(
                        Vendors.gst_number == gst_number,
                        Vendors.id != existing_vendor.id,
                    )
                )
                if gst_owner:
                    raise HTTPException(
                        status_code=409,
                        detail="This GST number is already registered.",
                    )

            pan_number = (vendor_input.pan_number or "").strip().upper() or None
            if pan_number:
                pan_owner = await db.scalar(
                    select(Vendors).where(
                        Vendors.pan_number == pan_number,
                        Vendors.id != existing_vendor.id,
                    )
                )
                if pan_owner:
                    raise HTTPException(
                        status_code=409,
                        detail="This PAN number is already registered.",
                    )

            existing_vendor.business_name = business_name
            existing_vendor.gst_number = gst_number
            existing_vendor.pan_number = pan_number

            bank_account_data = (
                vendor_input.bank_account.model_dump()
                if vendor_input.bank_account is not None
                else existing_vendor.bank_account_number
            )
            existing_vendor.bank_account_number = bank_account_data
            user.role = UserRole.HOTEL_OWNER

            await db.commit()
            await db.refresh(existing_vendor)
            return existing_vendor

        if gst_number:
            existing_gst = await db.scalar(
                select(Vendors).where(Vendors.gst_number == gst_number)
            )

            if existing_gst:
                raise HTTPException(
                    status_code=409,
                    detail="This GST number is already registered.",
                )

        commission_rate = vendor_input.commission_rate

        if commission_rate is None:
            commission_rate = Decimal(
                str(getattr(settings, "PLATFORM_FEE", 20))
            )

        if commission_rate < 0 or commission_rate > 100:
            raise HTTPException(
                status_code=422,
                detail="Commission rate must be between 0 and 100",
            )

        bank_account_data = None

        if vendor_input.bank_account is not None:
            bank_account_data = vendor_input.bank_account.model_dump()

        new_vendor = Vendors(
            user_id=user_id,
            business_name=business_name,
            gst_number=gst_number,
            pan_number=(vendor_input.pan_number or "").strip().upper() or None,
            status=VendorStatus.PENDING,
            commission_rate=commission_rate,
            bank_account_number=bank_account_data,
        )

        db.add(new_vendor)
        user.role = UserRole.HOTEL_OWNER
        await db.commit()
        await db.refresh(new_vendor)

        return new_vendor

    except HTTPException:
        await db.rollback()
        raise

    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Vendor application or GST number already exists.",
        ) from exc

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET VENDOR APPLICATION
# ============================================================

async def get_vendor_application_service(
    db: AsyncSession,
    user_id: int,
):
    return await db.scalar(
        select(Vendors).where(Vendors.user_id == user_id)
    )


# ============================================================
# KYC HELPERS
# ============================================================

REQUIRED_VENDOR_KYC_DOCUMENTS = 1


# ============================================================
# GET VENDOR KYC DOCUMENTS
# ============================================================

async def get_vendor_kyc_service(
    db: AsyncSession,
    user_id: int,
) -> list[KycDocument]:

    vendor = await db.scalar(
        select(Vendors).where(Vendors.user_id == user_id)
    )

    if vendor is None:
        return []

    result = await db.execute(
        select(KycDocument)
        .where(KycDocument.vendor_id == vendor.id)
        .order_by(KycDocument.created_at.desc())
        .limit(1)
    )

    latest_document = result.scalar_one_or_none()
    return [latest_document] if latest_document is not None else []


# ============================================================
# SUBMIT VENDOR KYC DOCUMENT
# ============================================================

async def submit_vendor_kyc_service(
    db: AsyncSession,
    user_id: int,
    document_type: KYCDocumentType,
    document_number: str,
    front_url: str,
    back_url: str | None,
):

    vendor = await db.scalar(
        select(Vendors)
        .where(Vendors.user_id == user_id)
        .with_for_update()
    )

    if vendor is None:
        raise HTTPException(
            status_code=404,
            detail="Submit your vendor application before KYC",
        )

    if get_enum_value(vendor.status) == "approved":
        raise HTTPException(
            status_code=409,
            detail="Your vendor account is already approved",
        )

    approved_document_id = await db.scalar(
        select(KycDocument.id)
        .where(
            KycDocument.vendor_id == vendor.id,
            KycDocument.status == KYCReviewStatus.APPROVED,
        )
        .limit(1)
    )

    if approved_document_id is not None:
        raise HTTPException(
            status_code=409,
            detail="Your vendor KYC is already approved",
        )

    pending_document_id = await db.scalar(
        select(KycDocument.id)
        .where(
            KycDocument.vendor_id == vendor.id,
            KycDocument.status == KYCReviewStatus.PENDING,
        )
        .limit(1)
    )

    if pending_document_id is not None:
        raise HTTPException(
            status_code=409,
            detail="Your government ID proof is already under review",
        )

    if not document_number or not document_number.strip():
        raise HTTPException(
            status_code=422,
            detail="Document number is required",
        )

    if not front_url or not front_url.strip():
        raise HTTPException(
            status_code=422,
            detail="Front document image is required",
        )

    document = KycDocument(
        user_id=user_id,
        vendor_id=vendor.id,
        type=document_type,
        doc_number=document_number.strip(),
        front_url=front_url.strip(),
        back_url=back_url.strip() if back_url else None,
        status=KYCReviewStatus.PENDING,
    )

    try:
        db.add(document)
        await db.commit()
        await db.refresh(document)
        return document

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET VENDOR PROFILE
# ============================================================

async def get_profile_available(
    db: AsyncSession,
    vendor_id: int,
):

    if not vendor_id:
        raise HTTPException(
            status_code=400,
            detail="Vendor ID is required",
        )

    vendor = await db.scalar(
        select(Vendors).where(Vendors.id == vendor_id)
    )

    if vendor is None:
        raise HTTPException(
            status_code=404,
            detail="Vendor profile not found",
        )

    return vendor


# ============================================================
# GET VENDOR HOTELS
# ============================================================

async def vendor_hotel_list_service(
    db: AsyncSession,
    vendor_id: int,
):

    if not vendor_id:
        raise HTTPException(
            status_code=400,
            detail="Vendor ID is required",
        )

    query = (
        select(Hotel)
        .options(
            selectinload(Hotel.hotel_images),
            selectinload(Hotel.rooms).selectinload(Room.room_images),
        )
        .where(Hotel.vendor_id == int(vendor_id))
        .order_by(Hotel.id.desc())
    )

    deleted_condition = hotel_not_deleted_condition()

    if deleted_condition is not None:
        query = query.where(deleted_condition)

    result = await db.execute(query)

    return result.scalars().unique().all()


# ============================================================
# GET VENDOR HOTEL BOOKINGS
# ============================================================

async def vendor_get_all_booking_service(
    db: AsyncSession,
    vendor_id: int,
):

    if not vendor_id:
        raise HTTPException(
            status_code=400,
            detail="Vendor ID is required",
        )

    result = await db.execute(
        select(Booking)
        .join(Booking.room)
        .join(Hotel, Room.hotel_id == Hotel.id)
        .options(*booking_loading_options())
        .where(Hotel.vendor_id == vendor_id)
        .order_by(Booking.created_at.desc())
    )

    return result.scalars().unique().all()


# ============================================================
# ACCEPT OR DECLINE HOTEL BOOKING
# ============================================================

async def vendor_update_booking_service(
    db: AsyncSession,
    vendor_id: int,
    booking_id: str,
    decision: str,
):

    if not vendor_id:
        raise HTTPException(
            status_code=400,
            detail="Vendor ID is required",
        )

    allowed_decisions = {"confirmed", "cancelled"}

    if decision not in allowed_decisions:
        raise HTTPException(
            status_code=422,
            detail="Decision must be confirmed or cancelled",
        )

    decision_status = get_booking_status(decision)
    pending_status = get_booking_status("pending")

    query = (
        select(Booking)
        .join(Booking.room)
        .join(Hotel, Room.hotel_id == Hotel.id)
        .options(*booking_loading_options())
        .where(Hotel.vendor_id == vendor_id)
    )

    if booking_id.isdigit():
        conditions = [Booking.id == int(booking_id)]

        if hasattr(Booking, "booking_number"):
            conditions.append(
                Booking.booking_number == booking_id
            )

        from sqlalchemy import or_
        query = query.where(or_(*conditions))

    elif hasattr(Booking, "booking_number"):
        query = query.where(
            Booking.booking_number == booking_id
        )

    else:
        raise HTTPException(
            status_code=422,
            detail="Booking number is not supported by this model",
        )

    booking = (
        await db.execute(query.with_for_update())
    ).scalar_one_or_none()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found for this vendor",
        )

    if booking.status != pending_status:
        raise HTTPException(
            status_code=409,
            detail="Only pending bookings can be accepted or declined",
        )

    try:
        booking.status = decision_status

        if decision == "cancelled":
            if hasattr(booking, "cancellation_reason"):
                booking.cancellation_reason = "Declined by vendor"

            if hasattr(booking, "cancelled_at"):
                booking.cancelled_at = datetime.now(
                    timezone.utc
                ).replace(tzinfo=None)

        status_label = "confirmed" if decision == "confirmed" else "declined"
        add_customer_notification(
            db=db,
            user_id=booking.user_id,
            notification_type="booking_status_updated",
            title="Booking request updated",
            message=f"Your booking {booking.booking_number} was {status_label} by the hotel.",
            booking_id=booking.id,
        )

        await db.commit()

        return await vendor_get_booking_by_id(
            db,
            booking.id,
            vendor_id,
        )

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ONE VENDOR BOOKING
# ============================================================

async def vendor_get_booking_by_id(
    db: AsyncSession,
    booking_id: int,
    vendor_id: int,
):

    result = await db.execute(
        select(Booking)
        .join(Booking.room)
        .join(Hotel, Room.hotel_id == Hotel.id)
        .options(*booking_loading_options())
        .where(
            Booking.id == booking_id,
            Hotel.vendor_id == vendor_id,
        )
    )

    booking = result.scalar_one_or_none()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found",
        )

    return booking


async def vendor_request_check_in_service(
    db: AsyncSession,
    vendor_id: int,
    booking_id: str,
):
    if not vendor_id:
        raise HTTPException(
            status_code=400,
            detail="Vendor ID is required",
        )

    query = (
        select(Booking)
        .join(Booking.room)
        .join(Hotel, Room.hotel_id == Hotel.id)
        .options(*booking_loading_options())
        .where(Hotel.vendor_id == vendor_id)
    )

    if booking_id.isdigit():
        from sqlalchemy import or_

        query = query.where(
            or_(
                Booking.id == int(booking_id),
                Booking.booking_number == booking_id,
            )
        )
    else:
        query = query.where(Booking.booking_number == booking_id)

    booking = (
        await db.execute(query.with_for_update())
    ).scalar_one_or_none()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found for this vendor",
        )

    if get_enum_value(booking.status) not in {
        BookingStatus.PENDING.value,
        BookingStatus.CONFIRMED.value,
    }:
        raise HTTPException(
            status_code=409,
            detail="Check-in can only be requested for a pending or confirmed booking",
        )

    if booking.check_in_verification_status in {"pending_admin", "verified"}:
        raise HTTPException(
            status_code=409,
            detail="This booking already has an active or verified check-in",
        )

    try:
        booking.check_in_verification_status = "pending_admin"
        add_customer_notification(
            db=db,
            user_id=booking.user_id,
            notification_type="check_in_verification_requested",
            title="Check-in submitted for verification",
            message=f"The hotel has submitted check-in for booking {booking.booking_number} for admin verification.",
            booking_id=booking.id,
        )
        await db.commit()
        return await vendor_get_booking_by_id(db, booking.id, vendor_id)
    except Exception:
        await db.rollback()
        raise


# ============================================================
# VENDOR HOTEL REVENUE
# ============================================================

async def vendor_revenue_service(
    db: AsyncSession,
    vendor_id: int,
    start_date,
    end_date,
):

    if not vendor_id:
        raise HTTPException(
            status_code=400,
            detail="Vendor ID is required",
        )

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="Start date cannot be after end date",
        )

    if not hasattr(Booking, "total_amount"):
        raise RuntimeError(
            "Booking model must contain total_amount for revenue calculation"
        )

    query = (
        select(
            Booking.total_amount,
            Vendors.commission_rate,
        )
        .join(Booking.room)
        .join(Hotel, Room.hotel_id == Hotel.id)
        .join(Vendors, Hotel.vendor_id == Vendors.id)
        .where(Hotel.vendor_id == vendor_id)
    )

    # Revenue is calculated using booking creation date.
    if start_date is not None:
        query = query.where(
            Booking.created_at >= start_date
        )

    if end_date is not None:
        query = query.where(
            Booking.created_at <= end_date
        )

    enum_class = get_booking_status_enum()

    revenue_statuses = [
        item
        for item in enum_class
        if item.value in {
            "confirmed",
            "active",
            "completed",
        }
    ]

    if revenue_statuses:
        query = query.where(
            Booking.status.in_(revenue_statuses)
        )

    result = await db.execute(query)

    rows = result.all()

    total_vendor_revenue = Decimal("0.00")
    total_platform_revenue = Decimal("0.00")
    total_bookings = 0

    for total_amount, commission_rate in rows:

        total_amount = Decimal(str(total_amount or 0))
        commission_rate = Decimal(str(commission_rate or 0))

        platform_commission = (
            total_amount * commission_rate
        ) / Decimal("100")

        vendor_amount = total_amount - platform_commission

        total_vendor_revenue += vendor_amount
        total_platform_revenue += platform_commission

        total_bookings += 1

    return {
        "currency": getattr(settings, "CURRENCY", "INR"),
        "total_bookings": total_bookings,
        "vendor_revenue": float(total_vendor_revenue),
        "platform_revenue": float(total_platform_revenue),
        "total_revenue": float(
            total_vendor_revenue + total_platform_revenue
        ),
    }
