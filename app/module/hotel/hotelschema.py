
from enum import Enum
from typing import Optional, Any

from pydantic import BaseModel, Field, ConfigDict, field_validator
from decimal import Decimal


# ============================================================
# HOTEL STATUS
# ============================================================

class HotelStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    ACTIVE = "active"
    INACTIVE = "inactive"


# ============================================================
# HOTEL TYPE
# ============================================================

class HotelType(str, Enum):
    HOTEL = "hotel"
    RESORT = "resort"
    GUEST_HOUSE = "guest_house"
    HOSTEL = "hostel"
    VILLA = "villa"
    APARTMENT = "apartment"


# ============================================================
# ROOM STATUS
# ============================================================

class RoomStatus(str, Enum):
    AVAILABLE = "available"
    BOOKED = "booked"
    MAINTENANCE = "maintenance"
    INACTIVE = "inactive"


# ============================================================
# ROOM TYPE
# ============================================================

class RoomType(str, Enum):
    SINGLE = "single"
    DOUBLE = "double"
    DELUXE = "deluxe"
    SUITE = "suite"
    FAMILY = "family"
    PRESIDENTIAL = "presidential"


class BedType(str, Enum):
    SINGLE = "single"
    DOUBLE = "double"
    QUEEN = "queen"
    KING = "king"
    TWIN = "twin"


# ============================================================
# CREATE HOTEL
# ============================================================

class CreateHotelInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    name: str = Field(
        ...,
        min_length=1,
        description="Hotel name",
    )

    hotel_type: HotelType

    vendor_id: int = Field(
        ...,
        ge=1,
    )

    city_id: int = Field(
        ...,
        ge=1,
    )

    location_id: int = Field(..., ge=1)

    address: str = Field(
        ...,
        min_length=1,
    )

    pincode: Optional[str] = None

    latitude: Optional[Decimal] = None

    longitude: Optional[Decimal] = None

    description: Optional[str] = None

    contact_email: Optional[str] = None

    contact_mobile: Optional[str] = None

    amenities: Optional[dict[str, Any]] = None

    images: list[str] = Field(default_factory=list, max_length=8)

    @field_validator("images")
    @classmethod
    def validate_images(cls, images: list[str]) -> list[str]:
        if images and len(images) < 4:
            raise ValueError("Upload at least 4 hotel photos")
        return images

    status: HotelStatus = HotelStatus.PENDING

    is_featured: bool = False


# ============================================================
# UPDATE HOTEL
# ============================================================

class UpdateHotelInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = Field(
        default=None,
        min_length=1,
    )

    hotel_type: Optional[HotelType] = None

    city_id: Optional[int] = None

    location_id: Optional[int] = None

    address: Optional[str] = None

    pincode: Optional[str] = None

    latitude: Optional[Decimal] = None

    longitude: Optional[Decimal] = None

    description: Optional[str] = None

    contact_email: Optional[str] = None

    contact_mobile: Optional[str] = None

    amenities: Optional[dict[str, Any]] = None

    images: Optional[list[str]] = None

    is_featured: Optional[bool] = None


# ============================================================
# HOTEL UPDATE STATUS
# ============================================================

class HotelUpdateStatusInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    status: HotelStatus


# ============================================================
# CREATE ROOM
# ============================================================

class CreateRoomInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    hotel_id: int = Field(
        ...,
        ge=1,
    )

    room_name: str = Field(
        ...,
        min_length=1,
    )

    room_number: str = Field(..., min_length=1, max_length=50)

    bed_type: BedType = BedType.DOUBLE

    room_type: RoomType

    description: Optional[str] = None

    capacity: int = Field(
        ...,
        ge=1,
    )

    total_rooms: int = Field(
        ...,
        ge=1,
    )

    price_per_night: Decimal = Field(
        ...,
        gt=0,
    )

    amenities: Optional[dict[str, Any]] = None

    images: list[str] = Field(
        ...,
        min_length=4,
        max_length=8,
        description="Upload at least 4 room photos",
    )

    status: RoomStatus = RoomStatus.AVAILABLE

    is_featured: bool = False


# ============================================================
# UPDATE ROOM
# ============================================================

class UpdateRoomInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    room_name: Optional[str] = None

    room_number: Optional[str] = None

    bed_type: Optional[BedType] = None

    room_type: Optional[RoomType] = None

    description: Optional[str] = None

    capacity: Optional[int] = Field(
        default=None,
        ge=1,
    )

    total_rooms: Optional[int] = Field(
        default=None,
        ge=1,
    )

    price_per_night: Optional[Decimal] = Field(
        default=None,
        gt=0,
    )

    amenities: Optional[dict[str, Any]] = None

    is_featured: Optional[bool] = None


# ============================================================
# ROOM UPDATE STATUS
# ============================================================

class RoomUpdateStatusInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    status: RoomStatus


# ============================================================
# URL PARAMS
# ============================================================

class HotelParams(BaseModel):
    id: int


class RoomParams(BaseModel):
    id: int


class HotelImageParams(BaseModel):
    id: int
    img_id: int


class CityParams(BaseModel):
    city_id: int


class LocationParams(BaseModel):
    location_id: int
