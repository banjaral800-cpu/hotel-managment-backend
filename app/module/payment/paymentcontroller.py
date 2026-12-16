
import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db
from app.shared.middleware.authmiddleware import get_current_user

from app.module.payment.paymentschema import (
    CreatePaymentOrderInput,
    CreatePaymentOrderResponse,
    VerifyPaymentInput,
    VerifyPaymentResponse,
)

from app.module.payment.paymentservice import (
    create_payment_order_service,
    verify_payment_service,
)

router = APIRouter()
 

logger = logging.getLogger(__name__)


def get_user_id(user: Any) -> int:
    if isinstance(user, dict):
        user_id = (
            user.get("userId")
            or user.get("user_id")
            or user.get("id")
        )
    else:
        user_id = (
            getattr(user, "userId", None)
            or getattr(user, "user_id", None)
            or getattr(user, "id", None)
        )

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="User ID not found",
        )

    return int(user_id)


# Create Razorpay Order
# POST /payments/create-order

@router.post(
    "/create-order",
    response_model=CreatePaymentOrderResponse,
)
async def create_payment_order_controller(
    payload: CreatePaymentOrderInput,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    return await create_payment_order_service(
        db=db,
        user_id=user_id,
        booking_id=payload.booking_id,
    )


# Verify Razorpay Payment
# POST /payments/verify

@router.post(
    "/verify",
    response_model=VerifyPaymentResponse,
)
async def verify_payment_controller(
    payload: VerifyPaymentInput,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    return await verify_payment_service(
        db=db,
        user_id=user_id,
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
    )
