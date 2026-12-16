from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Integer,
    DateTime,
    ForeignKey,
    Numeric,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.couponmodel import Coupon
    from app.shared.models.authmodel import User
    from app.shared.models.hotelbookingmodel import Booking


class CouponUsage(Base):
    __tablename__ = "coupon_usages"

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    coupon_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("coupons.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    coupon: Mapped["Coupon"] = relationship(
        "Coupon",
        back_populates="coupon_usages",
    )

    # Must match users.id (Integer)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    user: Mapped["User"] = relationship("User")

    # Must match bookings.id (BigInteger)
    booking_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("bookings.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    booking: Mapped["Booking"] = relationship("Booking")

    discount_applied: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return (
            f"<CouponUsage("
            f"id={self.id}, "
            f"coupon_id={self.coupon_id}, "
            f"user_id={self.user_id}, "
            f"booking_id={self.booking_id}, "
            f"discount_applied={self.discount_applied}"
            f")>"
        )