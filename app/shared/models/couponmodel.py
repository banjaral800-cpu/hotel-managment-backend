
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Index,
    Integer,
    Numeric,
    String,
    Enum as SQLEnum,
    func,
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.couponusagesmodel import CouponUsage


# COUPON TYPE
class CouponType(str, Enum):
    flat = "flat"
    percentage = "percentage"


class Coupon(Base):
    __tablename__ = "coupons"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # COUPON INFORMATION
    code: Mapped[str] = mapped_column(
        String(20),
        unique=True,
        nullable=False,
        index=True,
    )

    type: Mapped[CouponType] = mapped_column(
        SQLEnum(CouponType),
        default=CouponType.percentage,
        nullable=False,
    )

    value: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    max_discount: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 2),
        nullable=True,
    )

    min_booking_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        default=Decimal("0.00"),
        nullable=False,
    )

    # USAGE LIMITS
    usage_limit: Mapped[int | None] = mapped_column(
        Integer,
        default=0,
        nullable=True,
    )

    used_count: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    user_limit: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False,
    )

    # VALIDITY
    valid_from: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
    )

    valid_until: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(
    Boolean,
    default=True,
    nullable=False,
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

    # COUPON → COUPON USAGES
    coupon_usages: Mapped[list["CouponUsage"]] = relationship(
        "CouponUsage",
        back_populates="coupon",
    )

    # INDEXES
    __table_args__ = (
        Index("ix_coupons_valid_from", "valid_from"),
        Index("ix_coupons_valid_until", "valid_until"),
        Index("ix_coupons_is_active", "is_active"),
    )

    def __repr__(self) -> str:
        return (
            f"<Coupon("
            f"id={self.id}, "
            f"code='{self.code}', "
            f"type='{self.type}', "
            f"value={self.value}, "
            f"is_active={self.is_active}"
            f")>"
        )
