
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Enum as SQLEnum,
    func,
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.authmodel import User
    from app.shared.models.hotelmodel import Hotel
    from app.shared.models.roommodel import Room


# ==========================================================
# BOOKING STATUS
# ==========================================================

class BookingStatus(str, Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    CHECKED_IN = "checked_in"
    CHECKED_OUT = "checked_out"
    CANCELLED = "cancelled"


# ==========================================================
# BOOKING MODEL
# ==========================================================

class Booking(Base):
    __tablename__ = "bookings"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # BOOKING NUMBER
    booking_number: Mapped[str] = mapped_column(
        String(30),
        unique=True,
        nullable=False,
        index=True,
    )

    # USER
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    user: Mapped["User"] = relationship(
        "User",
        back_populates="bookings",
    )

    # HOTEL
    hotel_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("hotels.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    hotel: Mapped["Hotel"] = relationship(
        "Hotel",
        back_populates="bookings",
    )

    # ROOM
    room_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("rooms.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    room: Mapped["Room"] = relationship(
        "Room",
        back_populates="bookings",
    )

    # BOOKING DATES
    check_in: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
    )

    check_out: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
    )

    total_nights: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    # GUEST DETAILS
    adults: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False,
    )

    children: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    # AMOUNT DETAILS
    base_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        default=Decimal("0.00"),
        nullable=False,
    )

    tax_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        default=Decimal("0.00"),
        nullable=False,
    )

    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    # PAYMENT STATUS
    payment_status: Mapped[str] = mapped_column(
        String(30),
        default="pending",
        nullable=False,
    )

    # BOOKING STATUS
    status: Mapped[BookingStatus] = mapped_column(
        SQLEnum(
            BookingStatus,
            values_callable=lambda e: [item.value for item in e],
            name="booking_status",
        ),
        default=BookingStatus.PENDING,
        nullable=False,
        index=True,
    )

    check_in_verification_status: Mapped[str] = mapped_column(
        String(30),
        default="not_requested",
        nullable=False,
    )

    # CANCELLATION DETAILS
    cancellation_reason: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    cancelled_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # SPECIAL REQUESTS
    special_requests: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    # TIMESTAMPS
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return (
            f"<Booking("
            f"id={self.id}, "
            f"booking_number='{self.booking_number}', "
            f"user_id={self.user_id}, "
            f"hotel_id={self.hotel_id}, "
            f"room_id={self.room_id}, "
            f"status='{self.status.value if self.status else None}'"
            f")>"
        )
