
from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ============================================================
# BOOKING STATUS
# ============================================================

class BookingStatus(str, Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    CHECKED_IN = "checked_in"
    CHECKED_OUT = "checked_out"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


# ============================================================
# CREATE BOOKING
# ============================================================

class CreateBookingInput(BaseModel):

    hotel_id: int = Field(..., gt=0)
    room_id: int = Field(..., gt=0)

    check_in: date
    check_out: date

    adults: int = Field(default=1, ge=1)
    children: int = Field(default=0, ge=0)

    total_rooms: int = Field(default=1, ge=1)

    base_amount: Decimal = Field(..., ge=0)
    discount_amount: Decimal = Field(default=Decimal("0"), ge=0)
    tax_amount: Decimal = Field(default=Decimal("0"), ge=0)
    total_amount: Decimal = Field(..., ge=0)

    coupon_id: Optional[int] = None
    special_requests: Optional[str] = None

    @model_validator(mode="after")
    def validate_booking(self):

        if self.check_out <= self.check_in:
            raise ValueError("Check-out must be after check-in")

        if self.discount_amount > self.base_amount:
            raise ValueError("Discount cannot exceed base amount")

        return self


# ============================================================
# UPDATE BOOKING
# ============================================================

class UpdateBookingInput(BaseModel):

    check_in: Optional[date] = None
    check_out: Optional[date] = None

    adults: Optional[int] = Field(default=None, ge=1)
    children: Optional[int] = Field(default=None, ge=0)
    total_rooms: Optional[int] = Field(default=None, ge=1)

    special_requests: Optional[str] = None

    @model_validator(mode="after")
    def validate_dates(self):

        if self.check_in and self.check_out:
            if self.check_out <= self.check_in:
                raise ValueError("Check-out must be after check-in")

        return self


# ============================================================
# CANCEL BOOKING
# ============================================================

class CancelBooking(BaseModel):

    cancellation_reason: str = Field(
        ...,
        min_length=3,
        max_length=500
    )


# ============================================================
# BOOKING STATUS UPDATE
# ============================================================

class UpdateBookingStatus(BaseModel):

    status: BookingStatus


# ============================================================
# USER DETAILS
# ============================================================

class UserDetails(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: Optional[str] = None
    email: Optional[str] = None
    avatar: Optional[str] = None


# ============================================================
# BOOKING RESPONSE
# ============================================================

class BookingResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_number: str

    user_id: int
    hotel_id: int
    room_id: int

    check_in: date
    check_out: date

    adults: int
    children: int
    total_rooms: int

    base_amount: Decimal
    discount_amount: Decimal
    tax_amount: Decimal
    total_amount: Decimal

    coupon_id: Optional[int] = None
    status: BookingStatus

    cancellation_reason: Optional[str] = None
    cancelled_at: Optional[datetime] = None

    special_requests: Optional[str] = None

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


# ============================================================
# BOOKING QUERY PARAMS
# ============================================================

class BookingParams(BaseModel):

    id: Optional[int] = None
    booking_number: Optional[str] = None
    hotel_id: Optional[int] = None
    room_id: Optional[int] = None
    status: Optional[BookingStatus] = None
