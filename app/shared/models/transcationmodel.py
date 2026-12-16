
from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
from typing import Any, TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Integer,
    DateTime,
    Enum as SQLEnum,
    ForeignKey,
    Index,
    JSON,
    Numeric,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.authmodel import User
    from app.shared.models.hotelbookingmodel import Booking


class TransactionType(str, Enum):
    payment = "payment"
    refund_deposit = "refund_deposit"
    deposit_refund = "deposit_refund"


class TransactionStatus(str, Enum):
    created = "created"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    booking_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("bookings.id", ondelete="RESTRICT"),
        nullable=False,
    )

    booking: Mapped["Booking"] = relationship("Booking")

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    user: Mapped["User"] = relationship("User")

    razorpay_order_id: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        nullable=False,
    )

    razorpay_payment_id: Mapped[str | None] = mapped_column(
        String(100),
        unique=True,
        nullable=True,
    )

    razorpay_signature: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        default="INR",
        nullable=False,
    )

    type: Mapped[TransactionType] = mapped_column(
        SQLEnum(
            TransactionType,
            name="transaction_type",
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
        ),
        default=TransactionType.payment,
        nullable=False,
    )

    status: Mapped[TransactionStatus] = mapped_column(
        SQLEnum(
            TransactionStatus,
            name="transaction_status",
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
        ),
        default=TransactionStatus.created,
        nullable=False,
    )

    gateway_response: Mapped[dict[str, Any] | None] = mapped_column(
        JSON,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    __table_args__ = (
        Index("ix_transactions_booking_id", "booking_id"),
        Index("ix_transactions_user_id", "user_id"),
        Index("ix_transactions_type", "type"),
        Index("ix_transactions_status", "status"),
    )

    def __repr__(self) -> str:
        return (
            f"<Transaction("
            f"id={self.id}, "
            f"booking_id={self.booking_id}, "
            f"user_id={self.user_id}, "
            f"razorpay_order_id={self.razorpay_order_id!r}, "
            f"amount={self.amount}, "
            f"type={self.type.value!r}, "
            f"status={self.status.value!r}"
            f")>"
        )
