
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db

from app.module.admin.adminschema import (
    CreateAdminHotelInput,
    CreateAdminRoomInput,
    RejectionReasonRequest,
    UpdateUserRequest,
    UpdateBookingStatusRequest,
    UpdateCheckInVerificationRequest,
    UpdateHotelStatusRequest,
)

from app.module.admin.adminservice import (
    approve_kyc_service,
    calculate_admin_analytics,
    create_admin_hotel_service,
    create_admin_room_service,
    get_admin_hotels_service,
    get_admin_rooms_service,
    get_admin_vendors_service,
    get_admin_vendor_details_service,
    get_all_bookings_service,
    get_all_kyc_pending_service,
    get_vendor_monthly_revenue_service,
    get_user_history_service,
    get_users_history_service,
    reject_kyc_service,
    update_admin_booking_status_service,
    update_admin_check_in_verification_service,
    update_user_history_service,
    update_vendor_status_service,
)
from app.module.hotel.hotelservice import (
    add_image_rows,
    delete_room_service,
    hotel_image_rows,
    update_hotel_status_service,
    upload_hotel_property_images,
)

from app.shared.middleware.adminmiddleware import require_admin_auth
from app.shared.utlis.cloundinary import (
    cloudinary_asset_url,
    hotel_cloudinary_folder,
    upload_to_cloudinary,
)
from app.shared.models.adminmodel import Admin
from app.shared.models.hotelmodel import Hotel
from app.shared.models.hotelbookingmodel import (
    Booking,
    BookingStatus as ModelBookingStatus,
)


# =========================================================
# ROUTER
# =========================================================

router = APIRouter()


# =========================================================
# COMMON RESPONSE
# =========================================================

def success_response(
    message: str,
    data: Any = None,
    **extra: Any,
) -> dict:

    response = {
        "status": "success",
        "message": message,
        "data": data,
    }

    response.update(extra)

    return response


# =========================================================
# GET ALL HOTELS
# =========================================================

@router.get("/hotels")
async def get_admin_hotels_controller(
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    hotels = await get_admin_hotels_service(db)

    return success_response(
        "Hotels retrieved successfully",
        [
            {
                "id": hotel.id,
                "vendor_id": hotel.vendor_id,
                "vendor_name": hotel.vendor.user.name if hotel.vendor and hotel.vendor.user else "",
                "name": hotel.name,
                "address": hotel.address,
                "status": "active" if hotel.is_active else "inactive",
                "is_active": hotel.is_active,
                "created_at": hotel.created_at,
                "images": [image.url for image in getattr(hotel, "hotel_images", []) or [] if image.url],
                "room_count": len(getattr(hotel, "rooms", []) or []),
            }
            for hotel in hotels
        ],
    )


@router.patch("/hotels/{hotel_id}/status")
async def update_admin_hotel_status_controller(
    hotel_id: int,
    request: UpdateHotelStatusRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    hotel = await update_hotel_status_service(
        db=db,
        hotel_id=hotel_id,
        status_value=request.status,
    )

    return success_response(
        "Hotel status updated successfully",
        {
            "id": hotel.id,
            "status": "active" if hotel.is_active else "inactive",
            "is_active": hotel.is_active,
        },
    )


# =========================================================
# CREATE HOTEL
# =========================================================

@router.post(
    "/hotels",
    status_code=status.HTTP_201_CREATED,
)
async def create_admin_hotel_controller(
    hotel_data: CreateAdminHotelInput,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    hotel = await create_admin_hotel_service(
        db=db,
        hotel_data=hotel_data,
    )

    return success_response(
        "Hotel created successfully",
        {
            "id": hotel.id,
            "vendor_id": hotel.vendor_id,
            "city_id": hotel.city_id,
            "location_id": hotel.location_id,
            "name": hotel.name,
            "slug": hotel.slug,
            "address": hotel.address,
            "contact_mobile": hotel.contact_number,
            "contact_email": hotel.email,
            "is_active": hotel.is_active,
            "images": [image.url for image in getattr(hotel, "hotel_images", []) or [] if image.url],
        },
    )


@router.post("/hotels/with-images", status_code=status.HTTP_201_CREATED)
async def create_admin_hotel_with_images_controller(
    hotel_data_json: str = Form(...),
    images: list[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    try:
        hotel_data = CreateAdminHotelInput.model_validate_json(hotel_data_json)
    except ValidationError as error:
        raise HTTPException(status_code=422, detail=error.errors()) from error

    hotel_data.images = []
    try:
        hotel = await create_admin_hotel_service(
            db=db,
            hotel_data=hotel_data,
            commit=False,
        )
        image_urls = await upload_hotel_property_images(hotel, images)
        add_image_rows(db, hotel_image_rows(hotel.id, image_urls))
        hotel.is_active = True
        await db.commit()
        return success_response(
            "Hotel created successfully",
            {
                "id": hotel.id,
                "vendor_id": hotel.vendor_id,
                "name": hotel.name,
                "is_active": hotel.is_active,
                "images": image_urls,
            },
        )
    except Exception:
        await db.rollback()
        raise


@router.post("/upload-image")
async def upload_admin_image(
    image: UploadFile = File(...),
    hotel_id: int = Query(..., ge=1),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    if not current_admin:
        raise HTTPException(status_code=403, detail="Admin authentication required")

    hotel = await db.get(Hotel, hotel_id)
    if hotel is None:
        raise HTTPException(status_code=404, detail="Hotel not found")

    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=415, detail="Room photos must be images")

    content = await image.read(5 * 1024 * 1024 + 1)
    if not content or len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Each room image must be non-empty and no larger than 5 MB",
        )

    url = await upload_to_cloudinary(
        content,
        hotel_cloudinary_folder(hotel.name, hotel.id, "rooms"),
        image.filename or "room.jpg",
    )
    return success_response("Image uploaded successfully", {"url": url})


# =========================================================
# GET ALL ROOMS
# =========================================================

@router.get("/rooms")
async def get_admin_rooms_controller(
    hotel_id: int | None = Query(default=None, ge=1),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    rooms = await get_admin_rooms_service(
        db=db,
        hotel_id=hotel_id,
    )

    return success_response(
        "Rooms retrieved successfully",
        [
            {
                "id": room.id,
                "hotel_id": room.hotel_id,
                "name": room.name,
                "room_number": room.room_number,
                "room_type": getattr(room.room_type, "value", room.room_type),
                "bed_type": getattr(room.bed_type, "value", room.bed_type),
                "capacity": room.capacity,
                "total_rooms": room.total_rooms,
                "price_per_night": room.price_per_night,
                "status": getattr(room.status, "value", room.status),
                "amenities": room.amenities,
                "images": [image.url for image in getattr(room, "room_images", []) or [] if image.url],
                "hotel": {
                    "id": room.hotel.id,
                    "name": room.hotel.name,
                    "address": room.hotel.address,
                } if room.hotel else None,
            }
            for room in rooms
        ],
    )


# =========================================================
# CREATE ROOM
# =========================================================

@router.post(
    "/rooms",
    status_code=status.HTTP_201_CREATED,
)
async def create_admin_room_controller(
    room_data: CreateAdminRoomInput,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    room = await create_admin_room_service(
        db=db,
        room_data=room_data,
    )

    return success_response(
        "Room created successfully",
        {
            "id": room.id,
            "hotel_id": room.hotel_id,
            "name": room.name,
            "room_number": room.room_number,
            "room_type": getattr(room.room_type, "value", room.room_type),
            "bed_type": getattr(room.bed_type, "value", room.bed_type),
            "capacity": room.capacity,
            "total_rooms": room.total_rooms,
            "price_per_night": room.price_per_night,
            "status": getattr(room.status, "value", room.status),
            "images": [image.url for image in getattr(room, "room_images", []) or [] if image.url],
        },
    )


@router.delete("/rooms/{room_id}")
async def delete_admin_room_controller(
    room_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    deleted = await delete_room_service(db=db, room_id=room_id)
    return success_response("Room deleted successfully", {"id": room_id, "deleted": deleted})


# =========================================================
# GET ALL VENDORS
# =========================================================

@router.get("/vendors")
async def get_admin_vendors_controller(
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    vendors = await get_admin_vendors_service(db)

    return success_response(
        "Vendor applications retrieved successfully",
        [
            {
                "id": vendor.id,
                "user_id": vendor.user_id,
                "user_name": vendor.user.name if vendor.user else "",
                "email": vendor.user.email if vendor.user else "",
                "phone": vendor.user.mobile if vendor.user else "",
                "business_name": vendor.business_name,
                "status": getattr(vendor.status, "value", vendor.status),
                "rejection_reason": vendor.rejection_reason,
                "gst_number": vendor.gst_number,
                "pan_number": vendor.pan_number,
                "created_at": vendor.created_at,
                "kyc_documents": [
                    {
                        "id": document.id,
                        "user_id": document.user_id,
                        "user_name": vendor.user.name if vendor.user else "",
                        "vendor_id": document.vendor_id,
                        "document_type": getattr(document.type, "value", document.type),
                        "document_number": document.doc_number or "",
                        "document_url": cloudinary_asset_url(document.front_url),
                        "back_document_url": cloudinary_asset_url(document.back_url),
                        "front_url": cloudinary_asset_url(document.front_url),
                        "back_url": cloudinary_asset_url(document.back_url),
                        "status": getattr(document.status, "value", document.status),
                        "rejection_reason": document.rejection_reason,
                        "submitted_at": document.created_at,
                    }
                    for document in (vendor.user.kyc_documents if vendor.user else [])
                ],
            }
            for vendor in vendors
        ],
    )


@router.get("/vendors/{vendor_id}/revenue")
async def get_vendor_monthly_revenue_controller(
    vendor_id: int,
    year: int = Query(..., ge=1, le=9999),
    month: int = Query(..., ge=1, le=12),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    revenue = await get_vendor_monthly_revenue_service(
        db=db,
        vendor_id=vendor_id,
        year=year,
        month=month,
    )

    return success_response(
        "Hotelier monthly revenue retrieved successfully",
        revenue,
    )


@router.get("/vendors/{vendor_id}/details")
async def get_admin_vendor_details_controller(
    vendor_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    vendor = await get_admin_vendor_details_service(
        db=db,
        vendor_id=vendor_id,
    )
    raw_bank_details = vendor.bank_account_number
    bank_details = raw_bank_details if isinstance(raw_bank_details, dict) else {}
    account_number = str(bank_details.get("account_no") or "")

    return success_response(
        "Hotelier details retrieved successfully",
        {
            "id": vendor.id,
            "user_id": vendor.user_id,
            "user_name": vendor.user.name if vendor.user else "",
            "email": vendor.user.email if vendor.user else "",
            "phone": vendor.user.mobile if vendor.user else "",
            "business_name": vendor.business_name,
            "status": getattr(vendor.status, "value", vendor.status),
            "rejection_reason": vendor.rejection_reason,
            "gst_number": vendor.gst_number,
            "pan_number": vendor.pan_number,
            "commission_rate": str(vendor.commission_rate),
            "created_at": vendor.created_at,
            "approved_at": vendor.approved_at,
            "bank_account": (
                {
                    "account_holder_name": bank_details.get("account_holder_name", ""),
                    "masked_account_number": (
                        f"****{account_number[-4:]}" if account_number else ""
                    ),
                    "ifsc_code": bank_details.get("ifsc_code", ""),
                    "bank_address": bank_details.get("bank_address", ""),
                }
                if bank_details else None
            ),
            "kyc_documents": [
                {
                    "id": document.id,
                    "user_id": vendor.user_id,
                    "user_name": vendor.user.name if vendor.user else "",
                    "document_type": getattr(document.type, "value", document.type),
                    "type": getattr(document.type, "value", document.type),
                    "document_number": document.doc_number or "",
                    "doc_number": document.doc_number or "",
                    "document_url": cloudinary_asset_url(document.front_url),
                    "back_document_url": cloudinary_asset_url(document.back_url),
                    "front_url": cloudinary_asset_url(document.front_url),
                    "back_url": cloudinary_asset_url(document.back_url),
                    "status": getattr(document.status, "value", document.status),
                    "rejection_reason": document.rejection_reason,
                    "submitted_at": document.created_at,
                    "created_at": document.created_at,
                }
                for document in (vendor.user.kyc_documents if vendor.user else [])
            ],
            "properties": [
                {
                    "id": hotel.id,
                    "name": hotel.name,
                    "city": hotel.city.name if hotel.city else "",
                    "address": hotel.address,
                    "contact_number": hotel.contact_number,
                    "email": hotel.email,
                    "status": "active" if hotel.is_active else "inactive",
                    "listed_rooms": sum(room.total_rooms for room in hotel.rooms),
                    "room_types_count": len(hotel.rooms),
                    "rooms": [
                        {
                            "id": room.id,
                            "name": room.name,
                            "room_number": room.room_number,
                            "room_type": getattr(room.room_type, "value", room.room_type),
                            "bed_type": getattr(room.bed_type, "value", room.bed_type),
                            "capacity": room.capacity,
                            "total_rooms": room.total_rooms,
                            "price_per_night": str(room.price_per_night),
                            "status": getattr(room.status, "value", room.status),
                        }
                        for room in hotel.rooms
                    ],
                }
                for hotel in vendor.hotels
            ],
        },
    )


# =========================================================
# GET ADMIN ID HELPER
# =========================================================

async def get_admin_id(db: AsyncSession, current_admin: Any) -> int | None:
    email = current_admin.get("email") if isinstance(current_admin, dict) else getattr(current_admin, "email", None)
    if not email:
        return None
    return await db.scalar(select(Admin.id).where(Admin.email == email))


# =========================================================
# APPROVE VENDOR
# =========================================================

@router.patch("/vendors/{vendor_id}/approve")
async def approve_vendor_controller(
    vendor_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    admin_id = await get_admin_id(db, current_admin)

    vendor = await update_vendor_status_service(
        db=db,
        vendor_id=vendor_id,
        approved=True,
        admin_id=admin_id,
    )

    return success_response(
        "Vendor approved successfully",
        vendor,
    )


# =========================================================
# REJECT VENDOR
# =========================================================

@router.patch("/vendors/{vendor_id}/reject")
async def reject_vendor_controller(
    vendor_id: int,
    request: RejectionReasonRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    vendor = await update_vendor_status_service(
        db=db,
        vendor_id=vendor_id,
        approved=False,
        rejection_reason=request.rejection_reason,
    )

    return success_response(
        "Vendor rejected successfully",
        vendor,
    )


# =========================================================
# GET ALL USERS
# =========================================================

@router.get("/users")
async def get_all_users_controller(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    user_data = await get_users_history_service(
        db=db,
        page=page,
        limit=limit,
    )

    return success_response(
        message="Users fetched successfully",
        data=user_data.get("users", []),
        page_size=user_data.get("limit", limit),
        total_page=user_data.get("totalPages", 0),
        current_page=user_data.get("page", page),
        total_users=user_data.get("totalUsers", 0),
    )


# =========================================================
# GET USER BY ID
# =========================================================

@router.get("/users/{id}")
async def get_user_controller(
    id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    user_data = await get_user_history_service(
        db=db,
        user_id=id,
    )

    return success_response(
        "User fetched successfully",
        user_data,
    )


# =========================================================
# UPDATE USER
# =========================================================

@router.put("/users/{id}")
async def update_user_controller(
    id: int,
    user_data: UpdateUserRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    updated_user = await update_user_history_service(
        db=db,
        user_id=id,
        user_data=user_data,
    )

    return success_response(
        "User updated successfully",
        updated_user,
    )


# =========================================================
# GET ALL PENDING KYC
# =========================================================

@router.get("/kyc/pending")
async def get_all_pending_kyc_controller(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    kyc_data = await get_all_kyc_pending_service(
        db=db,
        page=page,
        limit=limit,
    )

    return success_response(
        message="Pending KYC list retrieved successfully",
        data=[
            {
                "id": document.id,
                "user_id": document.user_id,
                "user_name": document.user.name if document.user else "",
                "email": document.user.email if document.user else "",
                "phone": document.user.mobile if document.user else "",
                "vendor_id": document.vendor_id,
                "business_name": document.vendor.business_name if document.vendor else "",
                "document_type": getattr(document.type, "value", document.type),
                "document_number": document.doc_number or "",
                "document_url": cloudinary_asset_url(document.front_url),
                "back_document_url": cloudinary_asset_url(document.back_url),
                "status": getattr(document.status, "value", document.status),
                "submitted_at": document.created_at,
            }
            for document in kyc_data.get("kyc", [])
        ],
        page_size=kyc_data.get("limit", limit),
        total_page=kyc_data.get("totalPages", 0),
        current_page=kyc_data.get("page", page),
        total_items=kyc_data.get("totalPendingKyc", 0),
    )


# =========================================================
# APPROVE KYC
# =========================================================

@router.patch("/kyc/{id}/approve")
async def approve_kyc_controller(
    id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    admin_id = await get_admin_id(db, current_admin)

    kyc_data = await approve_kyc_service(
        db=db,
        kyc_id=id,
        reviewed_by=admin_id,
    )

    return success_response(
        "KYC approved successfully",
        {
            "id": kyc_data.id,
            "vendor_id": kyc_data.vendor_id,
            "status": getattr(kyc_data.status, "value", kyc_data.status),
        },
    )


# =========================================================
# REJECT KYC
# =========================================================

@router.patch("/kyc/{id}/reject")
async def reject_kyc_controller(
    id: int,
    request: RejectionReasonRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    admin_id = await get_admin_id(db, current_admin)

    kyc_data = await reject_kyc_service(
        db=db,
        kyc_id=id,
        rejection_reason=request.rejection_reason,
        reviewed_by=admin_id,
    )

    return success_response(
        "KYC rejected successfully",
        {
            "id": kyc_data.id,
            "vendor_id": kyc_data.vendor_id,
            "status": getattr(kyc_data.status, "value", kyc_data.status),
        },
    )


# =========================================================
# GET ALL HOTEL BOOKINGS
# =========================================================

@router.get("/booking")
async def get_all_bookings_controller(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    booking_data = await get_all_bookings_service(
        db=db,
        page=page,
        limit=limit,
    )

    return success_response(
        message="All hotel bookings retrieved successfully",
        data=booking_data.get("bookings", []),
        page_size=booking_data.get("limit", limit),
        total_page=booking_data.get("totalPages", 0),
        current_page=booking_data.get("page", page),
        total_items=booking_data.get("totalBookings", 0),
    )


# =========================================================
# ADMIN ANALYTICS
# =========================================================

@router.get("/analytics")
async def get_admin_analytics_controller(
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    result = await db.execute(
        select(Booking)
    )

    bookings = result.scalars().all()

    analytics = calculate_admin_analytics(bookings)

    return success_response(
        "Admin analytics retrieved successfully",
        analytics,
    )


# =========================================================
# UPDATE BOOKING STATUS
# =========================================================

@router.patch("/booking/{booking_id}/status")
async def update_admin_booking_status_controller(
    booking_id: str,
    payload: UpdateBookingStatusRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):

    try:
        booking_status = ModelBookingStatus(
            payload.status.value
        )
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid booking status for database model",
        )

    booking = await update_admin_booking_status_service(
        db=db,
        booking_id=booking_id,
        status_value=booking_status,
    )

    return success_response(
        "Booking status updated successfully",
        booking,
    )


@router.patch("/booking/{booking_id}/check-in-verification")
async def update_admin_check_in_verification_controller(
    booking_id: str,
    payload: UpdateCheckInVerificationRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: Any = Depends(require_admin_auth),
):
    booking = await update_admin_check_in_verification_service(
        db=db,
        booking_id=booking_id,
        decision=payload.decision.value,
    )
    return success_response(
        "Check-in verification updated successfully",
        booking,
    )
