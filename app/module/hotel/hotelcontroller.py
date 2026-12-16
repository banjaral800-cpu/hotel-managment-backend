
from datetime import datetime
from typing import Any, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db

from app.module.hotel.hotelservice import (
    create_hotel_service,
    delete_hotel_service,
    get_all_hotels_service,
    get_public_rooms_service,
    get_hotel_by_id_service,
    get_hotels_by_city_service,
    update_hotel_service,
    update_hotel_status_service,
    create_room_service,
    delete_room_service,
    get_room_by_id_service,
    get_rooms_by_hotel_service,
    update_room_service,
    update_room_status_service,
    get_room_availability_service,
    add_image_rows,
    hotel_image_rows,
    upload_hotel_property_images,
)

from app.module.hotel.hotelschema import (
    HotelStatus,
    RoomStatus,
    CreateHotelInput,
    UpdateHotelInput,
    CreateRoomInput,
    UpdateRoomInput,
)

from app.shared.middleware.vendormiddleware import get_current_vendor
from app.shared.utlis.cloundinary import hotel_cloudinary_folder, upload_to_cloudinary
from app.shared.models.hotelmodel import Hotel


router = APIRouter()


# ============================================================
# COMMON RESPONSE
# ============================================================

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


def catalog_hotel(hotel):
    rooms = hotel.rooms or []
    available_rooms = [
        room for room in rooms
        if getattr(room.status, "value", room.status) == "available"
    ]
    hotel_images = [
        image.url
        for image in getattr(hotel, "hotel_images", []) or []
        if image.url
    ]
    room_images = [
        image.url
        for room in rooms
        for image in room.room_images
        if image.url
    ]
    images = hotel_images or room_images
    amenities = set()
    for room in rooms:
        values = room.amenities
        if isinstance(values, dict):
            amenities.update(name for name, enabled in values.items() if enabled)
        elif isinstance(values, list):
            amenities.update(str(value) for value in values)

    prices = [float(room.price_per_night) for room in rooms if room.price_per_night is not None]
    price = min(prices, default=float(hotel.price_per_night or 0))
    image = images[0] if images else ""
    return {
        "id": hotel.id,
        "name": hotel.name,
        "city": hotel.city.name if hotel.city else "",
        "area": hotel.location.name if hotel.location else "",
        "address": hotel.address,
        "description": hotel.description or "",
        "image": image,
        "images": images,
        "rating": float(hotel.star_rating or 0),
        "reviews": 0,
        "price": price,
        "originalPrice": price,
        "type": "Hotel",
        "collection": "STAYZA SELECT" if hotel.is_featured else "Stayza",
        "amenities": sorted(amenities),
        "tags": [],
        "roomsAvailable": sum(room.total_rooms for room in available_rooms),
        "availableRooms": sum(room.total_rooms for room in available_rooms),
        "totalRooms": sum(room.total_rooms for room in rooms),
        "isFeatured": hotel.is_featured,
        "isCoupleFriendly": False,
        "ownerId": hotel.vendor_id,
        "status": "live" if hotel.is_active else "paused",
        "createdAt": hotel.created_at.isoformat() if hotel.created_at else None,
    }


def room_response(room):
    hotel = room.__dict__.get("hotel")
    room_images = room.__dict__.get("room_images", [])
    return {
        "id": room.id,
        "hotel_id": room.hotel_id,
        "name": room.name,
        "room_number": room.room_number,
        "room_type": getattr(room.room_type, "value", room.room_type),
        "bed_type": getattr(room.bed_type, "value", room.bed_type),
        "description": room.description,
        "capacity": room.capacity,
        "total_rooms": room.total_rooms,
        "price_per_night": float(room.price_per_night),
        "status": getattr(room.status, "value", room.status),
        "amenities": room.amenities,
        "images": [image.url for image in room_images if image.url],
        "hotel": {
            "id": hotel.id,
            "name": hotel.name,
            "city": hotel.city.name if hotel.__dict__.get("city") else "",
            "area": hotel.location.name if hotel.__dict__.get("location") else "",
            "address": hotel.address,
        } if hotel else None,
    }


def hotel_response(hotel):
    return {
        "id": hotel.id,
        "vendor_id": hotel.vendor_id,
        "city_id": hotel.city_id,
        "location_id": hotel.location_id,
        "name": hotel.name,
        "slug": hotel.slug,
        "description": hotel.description,
        "address": hotel.address,
        "contact_mobile": hotel.contact_number,
        "contact_email": hotel.email,
        "is_active": hotel.is_active,
        "is_featured": hotel.is_featured,
        "images": [
            image.url
            for image in getattr(hotel, "hotel_images", []) or []
            if image.url
        ],
    }


# ============================================================
# GET ALL HOTELS
# ============================================================

@router.get("")
async def get_all_hotels(
    page_no: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):

    result = await get_all_hotels_service(
        db=db,
        page_no=page_no,
        page_size=page_size,
    )

    return {
        "hotels": [catalog_hotel(hotel) for hotel in result["items"]],
        "total": result["total"],
        "totalPages": result["total_pages"],
        "currentPage": result["page_no"],
        "pageSize": result["page_size"],
    }


@router.get("/rooms")
async def get_public_rooms(
    page_no: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=100),
    city_id: int | None = Query(default=None, ge=1),
    db: AsyncSession = Depends(get_db),
):
    result = await get_public_rooms_service(
        db=db,
        page_no=page_no,
        page_size=page_size,
        city_id=city_id,
    )
    return {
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
                "images": [image.url for image in room.room_images if image.url],
                "hotel": {
                    "id": room.hotel.id,
                    "name": room.hotel.name,
                    "city": room.hotel.city.name if room.hotel.city else "",
                    "area": room.hotel.location.name if room.hotel.location else "",
                    "address": room.hotel.address,
                },
            }
            for room in result["items"]
        ],
        "total": result["total"],
        "page_no": result["page_no"],
        "page_size": result["page_size"],
        "total_pages": result["total_pages"],
    }


# ============================================================
# GET HOTELS BY CITY
# ============================================================

@router.get("/city/{city_id}")
async def get_hotels_by_city(
    city_id: int,
    db: AsyncSession = Depends(get_db),
):

    hotels = await get_hotels_by_city_service(
        db=db,
        city_id=city_id,
    )

    return success_response(
        "Hotels retrieved successfully for selected city",
        [catalog_hotel(hotel) for hotel in hotels],
    )


# ============================================================
# CREATE HOTEL
# VENDOR AUTHENTICATION REQUIRED
# ============================================================

@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
)
async def create_hotel(
    hotel_data: CreateHotelInput,
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    if vendor_id is None:
        raise HTTPException(
            status_code=403,
            detail="Vendor ID not found in authentication",
        )

    hotel = await create_hotel_service(
        db=db,
        hotel_data=hotel_data,
        vendor_id=int(vendor_id),
    )

    return success_response(
        "Hotel created successfully",
        hotel_response(hotel),
    )


@router.post("/with-images", status_code=status.HTTP_201_CREATED)
async def create_hotel_with_images(
    hotel_data_json: str = Form(...),
    images: list[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):
    try:
        hotel_data = CreateHotelInput.model_validate_json(hotel_data_json)
    except ValidationError as error:
        raise HTTPException(status_code=422, detail=error.errors()) from error

    vendor_id = current_vendor.get("vendorId") or current_vendor.get("vendor_id")
    if vendor_id is None:
        raise HTTPException(status_code=403, detail="Vendor ID not found in authentication")

    hotel_data.images = []
    try:
        hotel = await create_hotel_service(
            db=db,
            hotel_data=hotel_data,
            vendor_id=int(vendor_id),
            commit=False,
        )
        image_urls = await upload_hotel_property_images(hotel, images)
        add_image_rows(db, hotel_image_rows(hotel.id, image_urls))
        await db.commit()

        saved_hotel = await db.scalar(
            select(Hotel)
            .options(selectinload(Hotel.hotel_images))
            .where(Hotel.id == hotel.id)
        )
        return success_response(
            "Hotel created successfully",
            hotel_response(saved_hotel or hotel),
        )
    except Exception:
        await db.rollback()
        raise


@router.post("/upload-image")
async def upload_hotel_image(
    image: UploadFile = File(...),
    hotel_id: int = Query(..., ge=1),
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):
    if not current_vendor:
        raise HTTPException(status_code=403, detail="Vendor authentication required")

    vendor_id = current_vendor.get("vendorId") or current_vendor.get("vendor_id")
    hotel = await db.scalar(
        select(Hotel).where(
            Hotel.id == hotel_id,
            Hotel.vendor_id == vendor_id,
        )
    )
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


# ============================================================
# UPDATE HOTEL
# ============================================================

@router.put("/{id}")
async def update_hotel(
    id: int,
    hotel_data: UpdateHotelInput,
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    hotel = await update_hotel_service(
        db=db,
        hotel_id=id,
        hotel_data=hotel_data,
        vendor_id=int(vendor_id),
    )

    return success_response(
        "Hotel updated successfully",
        hotel_response(hotel),
    )


# ============================================================
# GET HOTEL BY ID
# ============================================================

@router.get("/{id}")
async def get_hotel_by_id(
    id: int,
    db: AsyncSession = Depends(get_db),
):

    hotel = await get_hotel_by_id_service(
        db=db,
        hotel_id=id,
    )

    return success_response(
        "Hotel retrieved successfully",
        catalog_hotel(hotel),
    )


# ============================================================
# DELETE HOTEL
# ============================================================

@router.delete("/{id}")
async def delete_hotel(
    id: int,
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    deleted = await delete_hotel_service(
        db=db,
        hotel_id=id,
        vendor_id=int(vendor_id),
    )

    return success_response(
        "Hotel deleted successfully",
        deleted,
    )


# ============================================================
# UPDATE HOTEL STATUS
# ============================================================

@router.patch("/{id}/status")
async def update_hotel_status(
    id: int,
    status_value: HotelStatus = Query(...),
    db: AsyncSession = Depends(get_db),
):

    hotel = await update_hotel_status_service(
        db=db,
        hotel_id=id,
        status_value=status_value,
    )

    return success_response(
        "Hotel status updated successfully",
        hotel_response(hotel),
    )


# ============================================================
# CREATE ROOM
# ============================================================

@router.post(
    "/rooms",
    status_code=status.HTTP_201_CREATED,
)
async def create_room(
    room_data: CreateRoomInput,
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    if vendor_id is None:
        raise HTTPException(
            status_code=403,
            detail="Vendor ID not found",
        )

    room = await create_room_service(
        db=db,
        room_data=room_data,
        vendor_id=int(vendor_id),
    )

    return success_response(
        "Room created successfully",
        room_response(room),
    )


# ============================================================
# GET ROOMS BY HOTEL
# ============================================================

@router.get("/{hotel_id}/rooms")
async def get_rooms_by_hotel(
    hotel_id: int,
    db: AsyncSession = Depends(get_db),
):

    rooms = await get_rooms_by_hotel_service(
        db=db,
        hotel_id=hotel_id,
    )

    return success_response(
        "Rooms retrieved successfully",
        [room_response(room) for room in rooms],
    )


# ============================================================
# GET ROOM BY ID
# ============================================================

@router.get("/rooms/{room_id}")
async def get_room_by_id(
    room_id: int,
    db: AsyncSession = Depends(get_db),
):

    room = await get_room_by_id_service(
        db=db,
        room_id=room_id,
    )

    return success_response(
        "Room retrieved successfully",
        room_response(room),
    )


# ============================================================
# UPDATE ROOM
# ============================================================

@router.put("/rooms/{room_id}")
async def update_room(
    room_id: int,
    room_data: UpdateRoomInput,
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    room = await update_room_service(
        db=db,
        room_id=room_id,
        room_data=room_data,
        vendor_id=int(vendor_id),
    )

    return success_response(
        "Room updated successfully",
        room_response(room),
    )


# ============================================================
# DELETE ROOM
# ============================================================

@router.delete("/rooms/{room_id}")
async def delete_room(
    room_id: int,
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    room = await get_room_by_id_service(
        db=db,
        room_id=room_id,
    )

    if room.hotel.vendor_id != int(vendor_id):
        raise HTTPException(
            status_code=403,
            detail="You cannot delete another vendor's room",
        )

    deleted = await delete_room_service(
        db=db,
        room_id=room_id,
    )

    return success_response(
        "Room deleted successfully",
        deleted,
    )


# ============================================================
# UPDATE ROOM STATUS
# ============================================================

@router.patch("/rooms/{room_id}/status")
async def update_room_status(
    room_id: int,
    status_value: RoomStatus = Query(...),
    db: AsyncSession = Depends(get_db),
    current_vendor: dict = Depends(get_current_vendor),
):

    vendor_id = (
        current_vendor.get("vendorId")
        or current_vendor.get("vendor_id")
    )

    room = await get_room_by_id_service(
        db=db,
        room_id=room_id,
    )

    if room.hotel.vendor_id != int(vendor_id):
        raise HTTPException(
            status_code=403,
            detail="You cannot update another vendor's room",
        )

    updated_room = await update_room_status_service(
        db=db,
        room_id=room_id,
        status_value=status_value,
    )

    return success_response(
        "Room status updated successfully",
        room_response(updated_room),
    )


# ============================================================
# ROOM AVAILABILITY
# ============================================================

@router.get("/rooms/{room_id}/availability")
async def get_room_availability(
    room_id: int,
    check_in: Optional[datetime] = None,
    check_out: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
):

    if (
        (check_in is None) != (check_out is None)
        or (
            check_in is not None
            and check_out is not None
            and check_out <= check_in
        )
    ):
        raise HTTPException(
            status_code=422,
            detail="Provide valid check-in and check-out dates",
        )

    availability = await get_room_availability_service(
        db=db,
        room_id=room_id,
        check_in=check_in,
        check_out=check_out,
    )

    return success_response(
        "Room availability retrieved successfully",
        availability,
    )
