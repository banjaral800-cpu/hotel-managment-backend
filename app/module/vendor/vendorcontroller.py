
from datetime import datetime, time
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db

from app.module.vendor.vendorschema import (
    CreateVendorInput,
    VendorBookingDecisionInput,
)

from app.module.vendor.vendorservice import (
    create_new_vendor_service,
    get_vendor_application_service,
    REQUIRED_VENDOR_KYC_DOCUMENTS,
    get_vendor_kyc_service,
    get_profile_available,
    submit_vendor_kyc_service,
    vendor_hotel_list_service,
    vendor_get_all_booking_service,
    vendor_revenue_service,
    vendor_request_check_in_service,
    vendor_update_booking_service,
)
from app.module.auth.authservice import generate_user_tokens
from app.shared.middleware.authmiddleware import get_current_user
from app.shared.models.authmodel import User
from app.shared.models.hotelvendor import Vendors
from app.shared.models.kycmodel import KYCDocumentType
from app.shared.utlis.cloundinary import (
    cloudinary_asset_url,
    cloudinary_folder_segment,
    upload_authenticated_to_cloudinary,
)


router = APIRouter()


# ============================================================
# AUTH HELPERS
# ============================================================

def get_authenticated_user_id(current_user: Any) -> int:
    """Extract authenticated user's database ID."""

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
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authenticated user ID",
        )


def require_vendor_role(current_user: Any) -> None:
    role = current_user.get("role") if isinstance(current_user, dict) else getattr(current_user, "role", None)
    normalized_role = str(getattr(role, "value", role)).strip().lower()
    if normalized_role not in ("vendor", "hotel_owner"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vendor login is required",
        )


def require_vendor_applicant(current_user: Any) -> None:
    role = current_user.get("role") if isinstance(current_user, dict) else getattr(current_user, "role", None)
    normalized_role = str(getattr(role, "value", role)).strip().lower()
    if normalized_role not in ("customer", "vendor", "hotel_owner"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A customer account is required to apply as a vendor",
        )


async def get_approved_vendor(
    db: AsyncSession,
    current_user: Any,
) -> Vendors:
    """
    Resolve vendor through authenticated user's ID.
    Do not assume user_id and vendor_id are the same.
    """

    require_vendor_role(current_user)
    user_id = get_authenticated_user_id(current_user)

    vendor = await db.scalar(
        select(Vendors).where(Vendors.user_id == user_id)
    )

    if vendor is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vendor application not found for this user",
        )

    vendor_status = getattr(
        vendor.status,
        "value",
        vendor.status,
    )

    if str(vendor_status).strip().lower() != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vendor account has not been approved",
        )

    return vendor


# ============================================================
# KYC RESPONSE
# ============================================================

def vendor_kyc_response(document):
    if document is None:
        return None

    return {
        "id": document.id,
        "vendor_id": document.vendor_id,
        "type": getattr(document.type, "value", document.type),
        "doc_number": document.doc_number,
        "front_url": cloudinary_asset_url(document.front_url),
        "back_url": cloudinary_asset_url(document.back_url),
        "status": getattr(
            document.status,
            "value",
            document.status,
        ),
        "rejection_reason": document.rejection_reason,
        "created_at": document.created_at,
    }


# ============================================================
# VENDOR APPLICATION STATUS
# ============================================================

@router.get("/application")
async def vendor_application_controller(
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    require_vendor_applicant(current_user)
    user_id = get_authenticated_user_id(current_user)

    vendor = await get_vendor_application_service(
        db=db,
        user_id=user_id,
    )

    return {
        "status": "success",
        "message": "Vendor application retrieved",
        "data": vendor,
    }


# ============================================================
# VENDOR ONBOARD
# ============================================================

@router.post(
    "/onboard",
    status_code=status.HTTP_201_CREATED,
)
async def vendor_on_board_controller(
    vendor_input: CreateVendorInput,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    require_vendor_applicant(current_user)
    user_id = get_authenticated_user_id(current_user)

    vendor_data = await create_new_vendor_service(
        db=db,
        user_id=user_id,
        vendor_input=vendor_input,
    )

    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Authenticated user not found",
        )

    access_token, refresh_token = await generate_user_tokens(user)
    user.remember_token = refresh_token
    await db.commit()

    return {
        "status": "success",
        "message": "Vendor application created successfully",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "data": vendor_data,
    }


# ============================================================
# VENDOR KYC STATUS
# ============================================================

@router.get("/kyc")
async def vendor_kyc_status_controller(
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    require_vendor_role(current_user)
    user_id = get_authenticated_user_id(current_user)

    documents = await get_vendor_kyc_service(
        db=db,
        user_id=user_id,
    )

    return {
        "status": "success",
        "message": "Vendor KYC status retrieved",
        "required_documents": REQUIRED_VENDOR_KYC_DOCUMENTS,
        "data": [
            vendor_kyc_response(document)
            for document in documents
        ],
    }


# ============================================================
# SUBMIT VENDOR KYC
# ============================================================

@router.post(
    "/kyc",
    status_code=status.HTTP_201_CREATED,
)
async def submit_vendor_kyc_controller(
    document_type: KYCDocumentType = Form(..., alias="type"),
    document_number: str = Form(
        ...,
        alias="doc_number",
        min_length=3,
        max_length=50,
    ),
    front_image: UploadFile = File(...),
    back_image: UploadFile | None = File(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    require_vendor_role(current_user)
    user_id = get_authenticated_user_id(current_user)

    vendor = await db.scalar(
        select(Vendors).where(Vendors.user_id == user_id)
    )
    if vendor is None:
        raise HTTPException(
            status_code=404,
            detail="Submit your vendor application before KYC",
        )

    kyc_folder = (
        f"vendor-kyc/{cloudinary_folder_segment(vendor.business_name) or 'vendor'}"
        f"-{vendor.id}"
    )

    async def upload_kyc_image(image: UploadFile) -> str:
        if (
            not image.content_type
            or not image.content_type.startswith("image/")
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="KYC files must be images",
            )

        content = await image.read(5 * 1024 * 1024 + 1)

        if not content or len(content) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Each KYC image must be non-empty and no larger than 5 MB",
            )

        return await upload_authenticated_to_cloudinary(
            content,
            kyc_folder,
            image.filename or "vendor-kyc.jpg",
        )

    front_url = await upload_kyc_image(front_image)

    back_url = None
    if back_image is not None:
        back_url = await upload_kyc_image(back_image)

    document = await submit_vendor_kyc_service(
        db=db,
        user_id=user_id,
        document_type=document_type,
        document_number=document_number.strip(),
        front_url=front_url,
        back_url=back_url,
    )

    return {
        "status": "success",
        "message": "Vendor KYC submitted for review",
        "data": vendor_kyc_response(document),
    }


# ============================================================
# VENDOR PROFILE
# ============================================================

@router.get("/profile")
async def vendor_profile_controller(
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    vendor = await get_approved_vendor(db, current_user)

    profile = await get_profile_available(
        db=db,
        vendor_id=vendor.id,
    )

    return {
        "status": "success",
        "message": "Vendor profile retrieved successfully",
        "data": profile,
    }


# ============================================================
# VENDOR HOTELS
# ============================================================

@router.get("/hotels")
async def vendor_hotel_controller(
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    vendor = await get_approved_vendor(db, current_user)

    hotels = await vendor_hotel_list_service(
        db=db,
        vendor_id=vendor.id,
    )

    return {
        "status": "success",
        "message": "Vendor hotels retrieved successfully",
        "data": [
            {
                "id": hotel.id,
                "vendor_id": hotel.vendor_id,
                "name": hotel.name,
                "address": hotel.address,
                "is_active": hotel.is_active,
                "images": [
                    image.url
                    for image in hotel.hotel_images
                    if image.url
                ],
                "rooms": [
                    {
                        "id": room.id,
                        "hotel_id": room.hotel_id,
                        "name": room.name,
                        "room_number": room.room_number,
                        "room_type": getattr(room.room_type, "value", room.room_type),
                        "bed_type": getattr(room.bed_type, "value", room.bed_type),
                        "capacity": room.capacity,
                        "total_rooms": room.total_rooms,
                        "price_per_night": float(room.price_per_night),
                        "status": getattr(room.status, "value", room.status),
                        "amenities": room.amenities,
                        "room_images": [
                            {"url": image.url}
                            for image in room.room_images
                            if image.url
                        ],
                    }
                    for room in hotel.rooms
                ],
            }
            for hotel in hotels
        ],
    }


# ============================================================
# VENDOR HOTEL BOOKINGS
# ============================================================

@router.get("/bookings")
async def vendor_booking_controller(
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    vendor = await get_approved_vendor(db, current_user)

    bookings = await vendor_get_all_booking_service(
        db=db,
        vendor_id=vendor.id,
    )

    return {
        "status": "success",
        "message": "Vendor hotel bookings retrieved successfully",
        "data": bookings,
    }


# ============================================================
# UPDATE BOOKING STATUS
# ============================================================

@router.patch("/bookings/{booking_id}/status")
async def vendor_update_booking_controller(
    booking_id: str,
    payload: VendorBookingDecisionInput,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    vendor = await get_approved_vendor(db, current_user)

    booking = await vendor_update_booking_service(
        db=db,
        vendor_id=vendor.id,
        booking_id=booking_id,
        decision=payload.status.value,
    )

    return {
        "status": "success",
        "message": "Hotel booking decision saved",
        "data": booking,
    }


@router.post("/bookings/{booking_id}/check-in-request")
async def vendor_request_check_in_controller(
    booking_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    vendor = await get_approved_vendor(db, current_user)
    booking = await vendor_request_check_in_service(
        db=db,
        vendor_id=vendor.id,
        booking_id=booking_id,
    )
    return {
        "status": "success",
        "message": "Check-in request sent for admin verification",
        "data": booking,
    }


# ============================================================
# VENDOR REVENUE
# ============================================================

@router.get("/revenue")
async def vendor_revenue_controller(
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    vendor = await get_approved_vendor(db, current_user)

    today = datetime.now()

    start_date = datetime.combine(
        today.date(),
        time.min,
    )

    end_date = datetime.combine(
        today.date(),
        time.max,
    )

    revenue_data = await vendor_revenue_service(
        db=db,
        vendor_id=vendor.id,
        start_date=start_date,
        end_date=end_date,
    )

    return {
        "status": "success",
        "message": "Hotel revenue data retrieved successfully",
        "data": revenue_data,
    }
