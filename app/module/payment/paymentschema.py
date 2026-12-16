
from pydantic import BaseModel, Field, ConfigDict


class CreatePaymentOrderInput(BaseModel):
    booking_id: int = Field(
        ...,
        gt=0,
        description="Valid booking ID",
    )


class CreatePaymentOrderResponse(BaseModel):
    order_id: str
    amount: int = Field(gt=0)
    currency: str = "INR"
    key_id: str
    booking_id: int


class VerifyPaymentInput(BaseModel):
    razorpay_order_id: str = Field(
        ...,
        min_length=1,
        max_length=100,
    )

    razorpay_payment_id: str = Field(
        ...,
        min_length=1,
        max_length=100,
    )

    razorpay_signature: str = Field(
        ...,
        min_length=1,
        max_length=255,
    )


class VerifyPaymentResponse(BaseModel):
    success: bool
    message: str
    payment_id: str | None = None
    booking_id: int | None = None
