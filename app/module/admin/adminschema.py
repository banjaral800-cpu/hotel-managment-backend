
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


# =========================================================
# QUERY PARAMS
# =========================================================

class QueryParams(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: Optional[int] = None
    page: int = Field(default=1, ge=1)
    limit: int = Field(default=20, ge=1, le=100)


# =========================================================
# USER STATUS
# =========================================================

class UserStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    BLOCKED = "blocked"


# =========================================================
# KYC STATUS
# =========================================================

class KYCStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


# =========================================================
# UPDATE USER REQUEST
# =========================================================

class UpdateUserRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = None
    email: Optional[str] = None
    mobile: Optional[str] = None
    status: Optional[UserStatus] = None
    kyc_status: Optional[KYCStatus] = None


class RejectionReasonRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rejection_reason: str = Field(min_length=3, max_length=1000)

    @field_validator("rejection_reason")
    @classmethod
    def validate_rejection_reason(cls, value: str) -> str:
        reason = value.strip()
        if not reason:
            raise ValueError("A rejection reason is required.")
        return reason


# =========================================================
# GET USER RESPONSE
# =========================================================

class GetUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uuid: str
    name: str
    email: str
    mobile: str

    avatar: Optional[str] = None

    status: UserStatus
    kyc_status: KYCStatus

    email_verified_at: Optional[datetime] = None
    mobile_verified_at: Optional[datetime] = None

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    remember_token: Optional[str] = None
    deleted_at: Optional[datetime] = None


# =========================================================
# KYC DOCUMENT TYPE
# =========================================================

class KYCDocumentType(str, Enum):
    AADHAR = "aadhar"
    DRIVING_LICENSE = "driving_license"
    PASSPORT = "passport"


# =========================================================
# KYC SUBMISSION
# =========================================================

class KYCSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: Optional[int] = None
    type: KYCDocumentType

    front_image: str
    back_image: Optional[str] = None

    doc_number: str


# =========================================================
# KYC RESPONSE
# =========================================================

class KycStatusResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int

    type: KYCDocumentType
    doc_number: Optional[str] = None

    front_url: str
    back_url: Optional[str] = None

    status: KYCStatus

    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[int] = None

    rejection_reason: Optional[str] = None

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


# =========================================================
# HOTEL STATUS
# =========================================================

class HotelStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    ACTIVE = "active"
    INACTIVE = "inactive"


# =========================================================
# ROOM STATUS
# =========================================================

class RoomStatus(str, Enum):
    AVAILABLE = "available"
    BOOKED = "booked"
    MAINTENANCE = "maintenance"
    INACTIVE = "inactive"


# =========================================================
# BOOKING STATUS
# =========================================================

class BookingStatus(str, Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    CHECKED_IN = "checked_in"
    CHECKED_OUT = "checked_out"
    CANCELLED = "cancelled"
    COMPLETED = "completed"


# =========================================================
# UPDATE BOOKING STATUS
# =========================================================

class UpdateBookingStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: BookingStatus


class CheckInVerificationDecision(str, Enum):
    VERIFIED = "verified"
    REJECTED = "rejected"


class UpdateCheckInVerificationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: CheckInVerificationDecision


# =========================================================
# UPDATE HOTEL STATUS
# =========================================================

class UpdateHotelStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: HotelStatus
    rejection_reason: Optional[str] = None


# =========================================================
# UPDATE ROOM STATUS
# =========================================================

class UpdateRoomStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: RoomStatus


# =========================================================
# ADMIN HOTEL INPUT
# =========================================================

class CreateAdminHotelInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vendor_id: int

    name: str
    description: Optional[str] = None

    city_id: int
    location_id: int

    address: str
    pincode: Optional[str] = None

    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None

    contact_email: Optional[str] = None
    contact_mobile: Optional[str] = None
    images: list[str] = Field(default_factory=list, max_length=8)

    @field_validator("images")
    @classmethod
    def validate_images(cls, images: list[str]) -> list[str]:
        if images and len(images) < 4:
            raise ValueError("Upload at least 4 hotel photos")
        return images


# =========================================================
# ADMIN ROOM INPUT
# =========================================================

class CreateAdminRoomInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    hotel_id: int

    room_name: str
    room_type: str
    room_number: str = Field(min_length=1, max_length=50)
    bed_type: str = "double"

    description: Optional[str] = None

    capacity: int = Field(ge=1)
    total_rooms: int = Field(ge=1)

    price_per_night: Decimal = Field(gt=0)

    amenities: Optional[list[str]] = None
    images: list[str] = Field(
        ...,
        min_length=4,
        max_length=8,
        description="Upload at least 4 room photos",
    )


# =========================================================
# USER DETAILS
# =========================================================

class UserDetails(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    avatar: Optional[str] = None


# =========================================================
# HOTEL DETAILS
# =========================================================

class HotelDetails(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


# =========================================================
# ROOM DETAILS
# =========================================================

class RoomDetails(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_name: str
    room_type: str


# =========================================================
# HOTEL BOOKING RESPONSE
# =========================================================

class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_number: str

    user_id: int
    hotel_id: int
    room_id: int

    check_in: datetime
    check_out: datetime

    total_nights: int

    base_amount: Decimal
    discount_amount: Optional[Decimal] = None
    tax_amount: Decimal
    total_amount: Decimal

    coupon_id: Optional[int] = None

    status: BookingStatus

    cancellation_reason: Optional[str] = None
    cancelled_at: Optional[datetime] = None

    special_requests: Optional[str] = None

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    user_details: Optional[UserDetails] = None
    hotel_details: Optional[HotelDetails] = None
    room_details: Optional[RoomDetails] = None
