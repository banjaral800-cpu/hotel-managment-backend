
from datetime import datetime, timezone
from math import ceil
import re
from typing import Optional
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.module.hotel.hotelschema import (
    HotelStatus,
    RoomStatus,
    CreateHotelInput,
    UpdateHotelInput,
    CreateRoomInput,
    UpdateRoomInput,
)

from app.shared.models.hotelmodel import Hotel
from app.shared.models.hotelimagemodel import HotelImage
from app.shared.models.roomimagemodel import RoomImage
from app.shared.models.roommodel import Room
from app.shared.models.hotelbookingmodel import Booking
from app.shared.models.hotelvendor import Vendors, VendorStatus
from app.shared.models.authmodel import User
from app.shared.utlis.cloundinary import hotel_cloudinary_folder, upload_to_cloudinary


# ============================================================
# COMMON HELPER
# ============================================================

def enum_value(value):
    return value.value if hasattr(value, "value") else value


def normalize_datetime(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def make_hotel_slug(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-") or "hotel"
    return f"{base}-{uuid4().hex[:8]}"


def add_image_rows(db: AsyncSession, rows: list) -> None:
    for row in rows:
        db.add(row)


def hotel_image_rows(
    hotel_id: int,
    urls: list[str] | None,
    start_order: int = 0,
) -> list[HotelImage]:
    rows = []
    for offset, url in enumerate(urls or []):
        index = start_order + offset
        cleaned = str(url).strip()
        if not cleaned:
            continue
        rows.append(
            HotelImage(
                hotel_id=hotel_id,
                url=cleaned,
                is_primary=index == 0,
                sort_order=index,
            )
        )
    return rows


async def upload_hotel_property_images(
    hotel: Hotel,
    images: list[UploadFile],
) -> list[str]:
    if not 4 <= len(images) <= 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Upload between 4 and 8 hotel photos",
        )

    folder = hotel_cloudinary_folder(hotel.name, hotel.id, "property")
    uploaded_urls = []
    for image in images:
        if not image.content_type or not image.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Property photos must be images",
            )
        content = await image.read(5 * 1024 * 1024 + 1)
        if not content or len(content) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Each image must be non-empty and no larger than 5 MB",
            )
        uploaded_urls.append(
            await upload_to_cloudinary(
                content,
                folder,
                image.filename or "property.jpg",
            )
        )
    return uploaded_urls


def room_image_rows(room_id: int, urls: list[str] | None) -> list[RoomImage]:
    rows = []
    for index, url in enumerate(urls or []):
        cleaned = str(url).strip()
        if not cleaned:
            continue
        rows.append(
            RoomImage(
                room_id=room_id,
                url=cleaned,
                is_primary=index == 0,
                sort_order=index,
            )
        )
    return rows


# ============================================================
# CREATE HOTEL
# ============================================================

async def create_hotel_service(
    db: AsyncSession,
    hotel_data: CreateHotelInput,
    vendor_id: int,
    commit: bool = True,
):
    try:
        if not vendor_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Vendor ID is required",
            )

        vendor = await db.scalar(
            select(Vendors)
            .options(selectinload(Vendors.user))
            .where(Vendors.id == vendor_id)
        )

        if vendor is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Vendor not found",
            )

        if enum_value(vendor.status) != "approved":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Vendor is not approved",
            )

        contact_number = hotel_data.contact_mobile or (vendor.user.mobile if vendor.user else None)
        if not contact_number:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A contact mobile number is required to create a hotel",
            )

        hotel = Hotel(
            vendor_id=vendor_id,
            name=hotel_data.name,
            slug=make_hotel_slug(hotel_data.name),
            city_id=hotel_data.city_id,
            location_id=hotel_data.location_id,
            address=hotel_data.address,
            description=hotel_data.description,
            contact_number=contact_number,
            email=hotel_data.contact_email or (vendor.user.email if vendor.user else None),
            is_active=(
                enum_value(hotel_data.status) in ("active", "approved")
                and len(hotel_data.images) >= 4
            ),
            is_featured=hotel_data.is_featured,
        )

        db.add(hotel)
        await db.flush()
        add_image_rows(db, hotel_image_rows(hotel.id, hotel_data.images))
        if commit:
            await db.commit()
        else:
            return hotel

        saved = await db.scalar(
            select(Hotel)
            .options(selectinload(Hotel.hotel_images))
            .where(Hotel.id == hotel.id)
        )
        return saved or hotel

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ALL HOTELS
# ============================================================

async def get_all_hotels_service(
    db: AsyncSession,
    page_no: int = 1,
    page_size: int = 10,
):
    page_no = max(page_no, 1)
    page_size = min(max(page_size, 1), 100)

    offset = (page_no - 1) * page_size

    count_result = await db.execute(
        select(func.count(Hotel.id))
        .join(Hotel.vendor)
        .where(
            Hotel.is_active.is_(True),
            Vendors.status == VendorStatus.APPROVED,
        )
    )

    total = count_result.scalar() or 0

    result = await db.execute(
        select(Hotel)
        .options(
            selectinload(Hotel.vendor),
            selectinload(Hotel.city),
            selectinload(Hotel.location),
            selectinload(Hotel.hotel_images),
            selectinload(Hotel.rooms).selectinload(Room.room_images),
        )
        .join(Hotel.vendor)
        .where(
            Hotel.is_active.is_(True),
            Vendors.status == VendorStatus.APPROVED,
        )
        .order_by(Hotel.id.desc())
        .offset(offset)
        .limit(page_size)
    )

    hotels = result.scalars().unique().all()

    return {
        "items": hotels,
        "total": total,
        "page_no": page_no,
        "page_size": page_size,
        "total_pages": ceil(total / page_size) if total else 0,
    }


async def get_public_rooms_service(
    db: AsyncSession,
    page_no: int = 1,
    page_size: int = 100,
    city_id: int | None = None,
):
    page_no = max(page_no, 1)
    page_size = min(max(page_size, 1), 100)
    offset = (page_no - 1) * page_size

    filters = [
        Room.deleted_at.is_(None),
        Room.status == "available",
        Hotel.is_active.is_(True),
        Vendors.status == VendorStatus.APPROVED,
    ]
    if city_id is not None:
        filters.append(Hotel.city_id == city_id)

    total = await db.scalar(
        select(func.count(Room.id))
        .join(Room.hotel)
        .join(Hotel.vendor)
        .where(*filters)
    ) or 0

    result = await db.execute(
        select(Room)
        .join(Room.hotel)
        .join(Hotel.vendor)
        .options(
            selectinload(Room.hotel).selectinload(Hotel.city),
            selectinload(Room.hotel).selectinload(Hotel.location),
            selectinload(Room.room_images),
        )
        .where(*filters)
        .order_by(Room.id.desc())
        .offset(offset)
        .limit(page_size)
    )
    rooms = result.scalars().unique().all()
    return {
        "items": rooms,
        "total": total,
        "page_no": page_no,
        "page_size": page_size,
        "total_pages": ceil(total / page_size) if total else 0,
    }


# ============================================================
# GET HOTELS BY CITY
# ============================================================

async def get_hotels_by_city_service(
    db: AsyncSession,
    city_id: int,
):
    if not city_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="City ID is required",
        )

    result = await db.execute(
        select(Hotel)
        .options(
            selectinload(Hotel.vendor),
            selectinload(Hotel.city),
            selectinload(Hotel.location),
            selectinload(Hotel.hotel_images),
            selectinload(Hotel.rooms).selectinload(Room.room_images),
        )
        .join(Hotel.vendor)
        .where(
            Hotel.city_id == city_id,
            Hotel.is_active.is_(True),
            Vendors.status == VendorStatus.APPROVED,
        )
        .order_by(Hotel.id.desc())
    )

    return result.scalars().unique().all()


# ============================================================
# GET HOTEL BY ID
# ============================================================

async def get_hotel_by_id_service(
    db: AsyncSession,
    hotel_id: int,
):
    if not hotel_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hotel ID is required",
        )

    result = await db.execute(
        select(Hotel)
        .options(
            selectinload(Hotel.vendor),
            selectinload(Hotel.city),
            selectinload(Hotel.location),
            selectinload(Hotel.hotel_images),
            selectinload(Hotel.rooms).selectinload(Room.room_images),
        )
        .where(
            Hotel.id == hotel_id,
        )
    )

    hotel = result.scalar_one_or_none()

    if hotel is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Hotel not found",
        )

    return hotel


# ============================================================
# UPDATE HOTEL
# ============================================================

async def update_hotel_service(
    db: AsyncSession,
    hotel_id: int,
    hotel_data: UpdateHotelInput,
    vendor_id: Optional[int] = None,
):
    try:
        if not hotel_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Hotel ID is required",
            )

        query = select(Hotel).where(Hotel.id == hotel_id)

        if vendor_id is not None:
            query = query.where(
                Hotel.vendor_id == vendor_id
            )

        result = await db.execute(query)
        hotel = result.scalar_one_or_none()

        if hotel is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Hotel not found",
            )

        update_data = hotel_data.model_dump(
            exclude_unset=True,
            exclude_none=True,
        )

        allowed_fields = {
            "name",
            "city_id",
            "location_id",
            "address",
            "description",
            "contact_email",
            "contact_mobile",
            "is_featured",
        }

        for field, value in update_data.items():
            if field == "contact_email":
                hotel.email = value
            elif field == "contact_mobile":
                hotel.contact_number = value
            elif field in allowed_fields:
                setattr(hotel, field, value)

        if "name" in update_data:
            hotel.slug = make_hotel_slug(hotel.name)

        await db.commit()
        await db.refresh(hotel)

        return hotel

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# UPDATE HOTEL STATUS
# ============================================================

async def update_hotel_status_service(
    db: AsyncSession,
    hotel_id: int,
    status_value: HotelStatus,
):
    try:
        result = await db.execute(
            select(Hotel).where(Hotel.id == hotel_id)
        )

        hotel = result.scalar_one_or_none()

        if hotel is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Hotel not found",
            )

        hotel.is_active = enum_value(status_value) in ("active", "approved")

        await db.commit()
        await db.refresh(hotel)

        return hotel

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# DELETE HOTEL
# SOFT DELETE
# ============================================================

async def delete_hotel_service(
    db: AsyncSession,
    hotel_id: int,
    vendor_id: Optional[int] = None,
):
    try:
        query = select(Hotel).where(Hotel.id == hotel_id)

        if vendor_id is not None:
            query = query.where(
                Hotel.vendor_id == vendor_id
            )

        result = await db.execute(query)
        hotel = result.scalar_one_or_none()

        if hotel is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Hotel not found",
            )

        hotel.is_active = False

        await db.commit()

        return True

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# CREATE ROOM
# ============================================================

async def create_room_service(
    db: AsyncSession,
    room_data: CreateRoomInput,
    vendor_id: int,
):
    try:
        if not vendor_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Vendor ID is required",
            )

        result = await db.execute(
            select(Hotel).where(
                Hotel.id == room_data.hotel_id,
                Hotel.vendor_id == vendor_id,
            )
        )

        hotel = result.scalar_one_or_none()

        if hotel is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Hotel not found for this vendor",
            )

        room = Room(
            hotel_id=room_data.hotel_id,
            room_number=room_data.room_number,
            name=room_data.room_name,
            room_type=room_data.room_type,
            bed_type=room_data.bed_type,
            description=room_data.description,
            capacity=room_data.capacity,
            total_rooms=room_data.total_rooms,
            total_beds=1,
            price_per_night=room_data.price_per_night,
            amenities=room_data.amenities,
            status=room_data.status or RoomStatus.AVAILABLE,
            is_featured=room_data.is_featured,
        )

        db.add(room)
        await db.flush()
        add_image_rows(db, room_image_rows(room.id, room_data.images))
        await db.commit()

        saved = await db.scalar(
            select(Room)
            .options(selectinload(Room.room_images), selectinload(Room.hotel))
            .where(Room.id == room.id)
        )
        return saved or room

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ROOMS BY HOTEL
# ============================================================

async def get_rooms_by_hotel_service(
    db: AsyncSession,
    hotel_id: int,
):
    result = await db.execute(
        select(Room)
        .options(selectinload(Room.room_images), selectinload(Room.hotel))
        .where(Room.hotel_id == hotel_id)
        .order_by(Room.id.desc())
    )

    return result.scalars().all()


# ============================================================
# GET ROOM BY ID
# ============================================================

async def get_room_by_id_service(
    db: AsyncSession,
    room_id: int,
):
    result = await db.execute(
        select(Room)
        .options(selectinload(Room.hotel), selectinload(Room.room_images))
        .where(Room.id == room_id)
    )

    room = result.scalar_one_or_none()

    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found",
        )

    return room


# ============================================================
# UPDATE ROOM
# ============================================================

async def update_room_service(
    db: AsyncSession,
    room_id: int,
    room_data: UpdateRoomInput,
    vendor_id: Optional[int] = None,
):
    try:
        query = (
            select(Room)
            .join(Hotel, Hotel.id == Room.hotel_id)
            .where(Room.id == room_id)
        )

        if vendor_id is not None:
            query = query.where(
                Hotel.vendor_id == vendor_id
            )

        result = await db.execute(query)
        room = result.scalar_one_or_none()

        if room is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Room not found",
            )

        update_data = room_data.model_dump(
            exclude_unset=True,
            exclude_none=True,
        )

        allowed_fields = {
            "room_number",
            "bed_type",
            "room_type",
            "description",
            "capacity",
            "total_rooms",
            "price_per_night",
            "amenities",
            "is_featured",
        }

        for field, value in update_data.items():
            if field == "room_name":
                room.name = value
            elif field in allowed_fields:
                setattr(room, field, value)

        await db.commit()
        await db.refresh(room)

        return room

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# UPDATE ROOM STATUS
# ============================================================

async def update_room_status_service(
    db: AsyncSession,
    room_id: int,
    status_value: RoomStatus,
):
    try:
        room = await db.get(Room, room_id)

        if room is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Room not found",
            )

        room.status = status_value

        await db.commit()
        await db.refresh(room)

        return room

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# DELETE ROOM
# ============================================================

async def delete_room_service(
    db: AsyncSession,
    room_id: int,
):
    try:
        room = await db.get(Room, room_id)

        if room is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Room not found",
            )

        await db.delete(room)
        await db.commit()

        return True

    except HTTPException:
        raise

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ROOM AVAILABILITY
# ============================================================

async def get_room_availability_service(
    db: AsyncSession,
    room_id: int,
    check_in: Optional[datetime] = None,
    check_out: Optional[datetime] = None,
):
    if not room_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Room ID is required",
        )

    room = await db.get(Room, room_id)

    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found",
        )

    if enum_value(room.status) != "available":
        return {
            "available": False,
            "status": enum_value(room.status),
            "available_rooms": 0,
        }

    check_in_time = normalize_datetime(
        check_in or datetime.now(timezone.utc)
    )

    check_out_time = normalize_datetime(
        check_out or check_in_time
    )

    if check_out_time <= check_in_time:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Check-out must be after check-in",
        )

    booking_result = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.room_id == room_id,
            Booking.status != "cancelled",
            Booking.check_in < check_out_time,
            Booking.check_out > check_in_time,
        )
    )

    booked_rooms = booking_result.scalar() or 0
    available_rooms = max(
        room.total_rooms - booked_rooms,
        0,
    )

    return {
        "available": available_rooms > 0,
        "status": (
            "available" if available_rooms > 0 else "booked"
        ),
        "total_rooms": room.total_rooms,
        "booked_rooms": booked_rooms,
        "available_rooms": available_rooms,
    }
