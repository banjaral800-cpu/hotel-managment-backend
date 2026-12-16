
from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


CouponType = Literal["flat", "percentage"]


# ============================================================
# CREATE COUPON
# ============================================================

class CouponCreate(BaseModel):

    model_config = ConfigDict(extra="forbid")

    code: str = Field(
        ...,
        min_length=1,
        max_length=100,
    )

    type: CouponType

    value: Decimal = Field(gt=0)

    max_discount: Optional[Decimal] = Field(
        default=None,
        gt=0,
    )

    min_booking_amount: Decimal = Field(
        default=Decimal("0"),
        ge=0,
    )

    usage_limit: Optional[int] = Field(
        default=None,
        ge=1,
    )

    used_count: int = Field(
        default=0,
        ge=0,
    )

    user_limit: int = Field(
        default=1,
        ge=1,
    )

    valid_from: datetime
    valid_until: datetime

    is_active: bool = True

    @model_validator(mode="after")
    def validate_coupon(self):

        if self.valid_until <= self.valid_from:
            raise ValueError(
                "Coupon expiry must be after valid-from date"
            )

        if self.type == "percentage" and self.value > 100:
            raise ValueError(
                "Percentage discount cannot exceed 100"
            )

        if (
            self.type == "flat"
            and self.max_discount is not None
        ):
            raise ValueError(
                "max_discount is only applicable to percentage coupons"
            )

        if (
            self.usage_limit is not None
            and self.used_count > self.usage_limit
        ):
            raise ValueError(
                "Used count cannot exceed usage limit"
            )

        return self


# ============================================================
# APPLY COUPON
# ============================================================

class CouponApply(BaseModel):

    coupon_id: Optional[int] = Field(
        default=None,
        gt=0,
    )

    code: str = Field(
        ...,
        min_length=1,
        max_length=100,
    )

    booking_amount: Decimal = Field(gt=0)


# ============================================================
# HOTEL PRICE REQUEST
# ============================================================

class PriceRequest(BaseModel):

    hotel_id: int = Field(gt=0)
    room_id: int = Field(gt=0)

    check_in: datetime
    check_out: datetime

    coupon_code: Optional[str] = None

    @model_validator(mode="after")
    def validate_dates(self):

        if self.check_out <= self.check_in:
            raise ValueError(
                "Check-out must be after check-in"
            )

        return self


# ============================================================
# APPLY COUPON RESPONSE
# ============================================================

class ApplyCouponResponse(BaseModel):

    coupon_id: Optional[int] = None

    code: str

    type: CouponType

    value: Decimal

    discount_amount: Decimal

    booking_amount: Decimal

    final_amount: Decimal


# ============================================================
# CALCULATE HOTEL PRICING
# ============================================================

class CalculatePricing(BaseModel):

    total_nights: int

    price_per_night: Decimal

    base_amount: Decimal

    tax_amount: Decimal

    discount_amount: Decimal

    total_amount: Decimal


# ============================================================
# COUPON USAGE RESPONSE
# ============================================================

class CouponUsageResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    coupon_id: int

    user_id: int

    booking_id: int

    discount_applied: Decimal

    created_at: Optional[datetime] = None
