
import json
import logging
from collections.abc import Mapping
from decimal import Decimal, ROUND_HALF_UP

import razorpay

from fastapi import HTTPException, status
from razorpay.errors import SignatureVerificationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.config.env import settings

from app.shared.models.hotelbookingmodel import Booking, BookingStatus
from app.shared.models.transcationmodel import (
    Transaction,
    TransactionStatus,
    TransactionType,
)

from app.module.payment.paymentschema import (
    CreatePaymentOrderResponse,
    VerifyPaymentResponse,
)

logger = logging.getLogger(__name__)


# -----------------------------------
# Razorpay Client
# -----------------------------------

def get_razorpay_client():
    key_id = settings.RAZORPAY_KEY_ID.strip()
    key_secret = settings.RAZORPAY_KEY_SECRET.strip()

    if not key_id or not key_secret:
        raise HTTPException(
            status_code=500,
            detail="Razorpay credentials are not configured.",
        )

    return razorpay.Client(
        auth=(key_id, key_secret)
    )


# -----------------------------------
# Helper Functions
# -----------------------------------

def amount_to_paise(amount: Decimal) -> int:
    amount = amount.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )

    return int(amount * 100)


def json_safe(value):
    return json.loads(
        json.dumps(value, default=str)
    )


def get_order_id(order: Mapping) -> str:
    order_id = order.get("id")

    if not isinstance(order_id, str) or not order_id:
        raise HTTPException(
            status_code=502,
            detail="Invalid Razorpay order response.",
        )

    return order_id


# -----------------------------------
# Create Payment Order
# -----------------------------------

async def create_payment_order_service(
    db: AsyncSession,
    user_id: int,
    booking_id: int,
):
    try:
        # Get booking and lock row
        result = await db.execute(
            select(Booking)
            .where(
                Booking.id == booking_id,
                Booking.user_id == user_id,
            )
            .with_for_update()
        )

        booking = result.scalar_one_or_none()

        if not booking:
            raise HTTPException(
                status_code=404,
                detail="Booking not found.",
            )

        if booking.status == BookingStatus.CANCELLED:
            raise HTTPException(
                status_code=400,
                detail="Cannot pay for a cancelled booking.",
            )

        # Check already paid
        paid_result = await db.execute(
            select(Transaction).where(
                Transaction.booking_id == booking.id,
                Transaction.user_id == user_id,
                Transaction.type == TransactionType.payment,
                Transaction.status == TransactionStatus.paid,
            )
        )

        if paid_result.scalar_one_or_none():
            raise HTTPException(
                status_code=409,
                detail="Booking has already been paid.",
            )

        # Calculate payable amount from database
        total_amount = Decimal(str(booking.total_amount))

        # If your Hotel Booking model has no security_deposit,
        # this will safely use zero.
        security_deposit = Decimal(
            str(getattr(booking, "security_deposit", 0) or 0)
        )

        payable_amount = total_amount + security_deposit
        amount_paise = amount_to_paise(payable_amount)

        if amount_paise <= 0:
            raise HTTPException(
                status_code=400,
                detail="Booking amount must be greater than zero.",
            )

        client = get_razorpay_client()
        key_id = settings.RAZORPAY_KEY_ID.strip()

        # Create Razorpay order
        order = await run_in_threadpool(
            client.order.create,
            data={
                "amount": amount_paise,
                "currency": "INR",
                "receipt": f"booking_{booking.id}",
                "notes": {
                    "booking_id": str(booking.id),
                    "user_id": str(user_id),
                },
            },
        )

        order_id = get_order_id(order)

        # Save transaction
        transaction = Transaction(
            booking_id=booking.id,
            user_id=user_id,
            razorpay_order_id=order_id,
            amount=payable_amount,
            currency="INR",
            type=TransactionType.payment,
            status=TransactionStatus.created,
            gateway_response=json_safe(order),
        )

        db.add(transaction)
        await db.commit()

        return CreatePaymentOrderResponse(
            order_id=order_id,
            amount=amount_paise,
            currency="INR",
            key_id=key_id,
            booking_id=booking.id,
        )

    except HTTPException:
        await db.rollback()
        raise

    except Exception as exc:
        await db.rollback()
        logger.exception("Payment order creation failed")

        raise HTTPException(
            status_code=502,
            detail="Unable to create payment order.",
        ) from exc


# -----------------------------------
# Verify Payment
# -----------------------------------

async def verify_payment_service(
    db: AsyncSession,
    user_id: int,
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
):
    try:
        # Find transaction and lock it
        result = await db.execute(
            select(Transaction)
            .where(
                Transaction.razorpay_order_id == razorpay_order_id,
                Transaction.user_id == user_id,
                Transaction.type == TransactionType.payment,
            )
            .with_for_update()
        )

        transaction = result.scalar_one_or_none()

        if not transaction:
            raise HTTPException(
                status_code=404,
                detail="Payment order not found.",
            )

        # Idempotency check
        if transaction.status == TransactionStatus.paid:
            if transaction.razorpay_payment_id == razorpay_payment_id:
                return VerifyPaymentResponse(
                    success=True,
                    message="Payment already verified.",
                    payment_id=transaction.razorpay_payment_id,
                    booking_id=transaction.booking_id,
                )

            raise HTTPException(
                status_code=409,
                detail="This order has already been paid.",
            )

        # Get booking and lock it
        booking_result = await db.execute(
            select(Booking)
            .where(
                Booking.id == transaction.booking_id,
                Booking.user_id == user_id,
            )
            .with_for_update()
        )

        booking = booking_result.scalar_one_or_none()

        if not booking:
            raise HTTPException(
                status_code=404,
                detail="Booking not found.",
            )

        if booking.status == BookingStatus.CANCELLED:
            raise HTTPException(
                status_code=409,
                detail="Booking is cancelled. Contact support.",
            )

        client = get_razorpay_client()

        # Verify Razorpay signature
        await run_in_threadpool(
            client.utility.verify_payment_signature,
            {
                "razorpay_order_id": transaction.razorpay_order_id,
                "razorpay_payment_id": razorpay_payment_id,
                "razorpay_signature": razorpay_signature,
            },
        )

        # Fetch payment from Razorpay
        payment = await run_in_threadpool(
            client.payment.fetch,
            razorpay_payment_id,
        )

        # Validate order ID
        if payment.get("order_id") != transaction.razorpay_order_id:
            raise HTTPException(
                status_code=400,
                detail="Payment does not match the order.",
            )

        # Validate amount
        expected_amount = amount_to_paise(
            Decimal(str(transaction.amount))
        )

        if int(payment.get("amount", -1)) != expected_amount:
            raise HTTPException(
                status_code=400,
                detail="Payment amount does not match.",
            )

        # Validate currency
        if payment.get("currency") != transaction.currency:
            raise HTTPException(
                status_code=400,
                detail="Payment currency does not match.",
            )

        # Only captured payment is successful
        if payment.get("status") != "captured":
            raise HTTPException(
                status_code=409,
                detail="Payment is not captured yet.",
            )

        # Prevent payment ID reuse
        duplicate_result = await db.execute(
            select(Transaction).where(
                Transaction.razorpay_payment_id == razorpay_payment_id,
                Transaction.id != transaction.id,
            )
        )

        if duplicate_result.scalar_one_or_none():
            raise HTTPException(
                status_code=409,
                detail="Payment ID is already used.",
            )

        # Update transaction
        transaction.razorpay_payment_id = razorpay_payment_id
        transaction.razorpay_signature = razorpay_signature
        transaction.status = TransactionStatus.paid
        transaction.gateway_response = json_safe(payment)

        # Confirm booking
        booking.status = BookingStatus.CONFIRMED

        await db.commit()

        return VerifyPaymentResponse(
            success=True,
            message="Payment verified and booking confirmed.",
            payment_id=razorpay_payment_id,
            booking_id=booking.id,
        )

    except SignatureVerificationError as exc:
        await db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Invalid Razorpay payment signature.",
        ) from exc

    except HTTPException:
        await db.rollback()
        raise

    except Exception as exc:
        await db.rollback()
        logger.exception("Payment verification failed")

        raise HTTPException(
            status_code=502,
            detail="Unable to verify payment. Please retry.",
        ) from exc
