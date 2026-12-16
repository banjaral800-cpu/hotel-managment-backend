
from datetime import date
from typing import Optional

import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db

from app.module.booking.bookingschema import (
    CreateBookingInput,
    CancelBooking,
)

from app.module.booking.bookingservice import (
    create_new_booking_service,
    get_booking_details_service,
    get_user_bookings_service,
    cancel_booking_service,
    extend_booking_service,
)

from app.shared.middleware.authmiddleware import get_current_user
from app.shared.models.hotelbookingmodel import Booking
from app.shared.models.notifactionmodel import NotificationsLog


router = APIRouter()


# ============================================================
# EXTEND BOOKING REQUEST
# ============================================================

class ExtendBookingRequest(BaseModel):
    new_date: date


# ============================================================
# COMMON RESPONSE
# ============================================================

def success_response(
    message: str,
    data=None,
):
    return {
        "status": "success",
        "message": message,
        "data": data,
    }


def booking_details_response(booking: Booking) -> dict:
    user = booking.user
    hotel = booking.hotel
    room = booking.room

    return {
        "id": booking.id,
        "booking_number": booking.booking_number,
        "user_id": booking.user_id,
        "hotel_id": booking.hotel_id,
        "room_id": booking.room_id,
        "check_in": booking.check_in,
        "check_out": booking.check_out,
        "total_nights": booking.total_nights,
        "adults": booking.adults,
        "children": booking.children,
        "base_amount": booking.base_amount,
        "discount_amount": booking.discount_amount,
        "tax_amount": booking.tax_amount,
        "total_amount": booking.total_amount,
        "payment_status": booking.payment_status,
        "status": getattr(booking.status, "value", booking.status),
        "check_in_verification_status": booking.check_in_verification_status,
        "special_requests": booking.special_requests,
        "cancellation_reason": booking.cancellation_reason,
        "created_at": booking.created_at,
        "user": (
            {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "mobile": user.mobile,
            }
            if user else None
        ),
        "hotel": (
            {
                "id": hotel.id,
                "name": hotel.name,
                "address": hotel.address,
                "city": hotel.city.name if hotel.city else "",
                "contact_number": hotel.contact_number,
                "email": hotel.email,
            }
            if hotel else None
        ),
        "room": (
            {
                "id": room.id,
                "name": room.name,
                "room_number": room.room_number,
                "room_type": getattr(room.room_type, "value", room.room_type),
                "bed_type": getattr(room.bed_type, "value", room.bed_type),
                "capacity": room.capacity,
                "description": room.description,
                "price_per_night": room.price_per_night,
            }
            if room else None
        ),
    }


# ============================================================
# AUTHENTICATED USER ID
# ============================================================

def get_user_id(current_user) -> int:

    if isinstance(current_user, dict):
        user_id = (
            current_user.get("userId")
            or current_user.get("user_id")
            or current_user.get("id")
            or current_user.get("sub")
        )
    else:
        user_id = (
            getattr(current_user, "userId", None)
            or getattr(current_user, "user_id", None)
            or getattr(current_user, "id", None)
            or getattr(current_user, "sub", None)
        )

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user ID not found",
        )

    try:
        return int(user_id)
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authenticated user ID",
        ) from exc


def notification_response(notification: NotificationsLog) -> dict:
    payload = notification.payload or {}
    return {
        "id": notification.id,
        "type": notification.type,
        "title": payload.get("title", "Booking update"),
        "message": payload.get("message", ""),
        "booking_id": payload.get("booking_id"),
        "read": bool(payload.get("read", False)),
        "created_at": notification.created_at,
    }


# ============================================================
# CUSTOMER NOTIFICATIONS
# ============================================================

@router.get("/notifications")
async def get_my_notifications(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)
    result = await db.execute(
        select(NotificationsLog)
        .where(NotificationsLog.user_id == user_id)
        .order_by(desc(NotificationsLog.created_at))
        .limit(50)
    )
    notifications = result.scalars().all()
    items = [notification_response(item) for item in notifications]

    return success_response(
        "Notifications retrieved successfully",
        items,
    ) | {
        "unread_count": sum(not item["read"] for item in items),
    }


@router.patch("/notifications/read-all")
async def mark_all_notifications_read(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)
    result = await db.execute(
        select(NotificationsLog).where(NotificationsLog.user_id == user_id)
    )
    notifications = result.scalars().all()
    for notification in notifications:
        payload = dict(notification.payload or {})
        payload["read"] = True
        notification.payload = payload

    await db.commit()
    return success_response("Notifications marked as read", {"updated": len(notifications)})


@router.patch("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)
    notification = await db.scalar(
        select(NotificationsLog).where(
            NotificationsLog.id == notification_id,
            NotificationsLog.user_id == user_id,
        )
    )
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    payload = dict(notification.payload or {})
    payload["read"] = True
    notification.payload = payload
    await db.commit()

    return success_response(
        "Notification marked as read",
        notification_response(notification),
    )


# ============================================================
# CREATE BOOKING
# POST /api/v1/bookings
# ============================================================

@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
)
async def create_new_booking(
    booking_data: CreateBookingInput,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):

    user_id = get_user_id(current_user)

    try:
        booking = await create_new_booking_service(
            db=db,
            booking_data=booking_data,
            user_id=user_id,
        )

        return success_response(
            message="Hotel booking created successfully",
            data=booking,
        )

    except HTTPException:
        raise

    except Exception as error:
        logging.exception("HOTEL BOOKING CREATION FAILED")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create hotel booking",
        ) from error


# ============================================================
# GET MY BOOKINGS
# GET /api/v1/bookings/my-bookings
# ============================================================

@router.get("/my-bookings")
async def get_my_bookings(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):

    user_id = get_user_id(current_user)

    bookings = await get_user_bookings_service(
        db=db,
        user_id=user_id,
    )

    return success_response(
        message="Your bookings retrieved successfully",
        data=[booking_details_response(booking) for booking in bookings],
    )


# ============================================================
# GET BOOKING DETAILS
# GET /api/v1/bookings/{booking_id}
# ============================================================

@router.get("/{booking_id}")
async def get_booking_details_by_id(
    booking_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):

    user_id = get_user_id(current_user)

    if booking_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid booking ID is required",
        )

    booking = await get_booking_details_service(
        db=db,
        booking_id=booking_id,
    )

    if int(booking.user_id) != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    return success_response(
        message="Booking retrieved successfully",
        data=booking_details_response(booking),
    )


# ============================================================
# CANCEL BOOKING
# PATCH /api/v1/bookings/{booking_id}/cancel
# ============================================================

@router.patch("/{booking_id}/cancel")
async def cancel_booking(
    booking_id: int,
    cancel_data: CancelBooking,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):

    user_id = get_user_id(current_user)

    if booking_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid booking ID is required",
        )

    booking = await cancel_booking_service(
        db=db,
        booking_id=booking_id,
        user_id=user_id,
        cancel_data=cancel_data,
    )

    return success_response(
        message="Booking cancelled successfully",
        data=booking,
    )


# ============================================================
# EXTEND BOOKING
# PATCH /api/v1/bookings/{booking_id}/extend
# ============================================================

@router.patch("/{booking_id}/extend")
async def extend_booking_controller(
    booking_id: int,
    request_data: ExtendBookingRequest,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):

    user_id = get_user_id(current_user)

    if booking_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid booking ID is required",
        )

    booking = await extend_booking_service(
        db=db,
        user_id=user_id,
        booking_id=booking_id,
        new_date=request_data.new_date,
    )

    return success_response(
        message="Booking extended successfully",
        data=booking,
    )
