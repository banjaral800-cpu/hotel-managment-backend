
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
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
    from app.shared.models.roommodel import Room


# VENDOR STATUS
class VendorStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class Vendors(Base):
    __tablename__ = "vendors"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # USER
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
        index=True,
    )

    user: Mapped["User"] = relationship(
        "User",
        back_populates="vendor",
    )

    # BUSINESS INFORMATION
    business_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    gst_number: Mapped[str | None] = mapped_column(
        String(15),
        unique=True,
        nullable=True,
        index=True,
    )

    pan_number: Mapped[str | None] = mapped_column(
        String(10),
        unique=True,
        nullable=True,
        index=True,
    )

    rejection_reason: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    # VENDOR STATUS
    status: Mapped[VendorStatus] = mapped_column(
        SQLEnum(
            VendorStatus,
            values_callable=lambda e: [item.value for item in e],
            name="vendor_status",
        ),
        default=VendorStatus.PENDING,
        nullable=False,
        index=True,
    )

    # APPROVAL DETAILS
    approved_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("admins.id", ondelete="SET NULL"),
        nullable=True,
    )

    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # COMMISSION
    commission_rate: Mapped[Decimal] = mapped_column(
        Numeric(5, 2),
        default=Decimal("20.00"),
        nullable=False,
    )

    # BANK ACCOUNT DETAILS
    bank_account_number: Mapped[dict[str, Any] | None] = mapped_column(
        JSON,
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

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # VENDOR → HOTELS
    hotels: Mapped[list["Hotel"]] = relationship(
        "Hotel",
        back_populates="vendor",
    )

    def __repr__(self) -> str:
        return (
            f"<Vendors("
            f"id={self.id}, "
            f"user_id={self.user_id}, "
            f"business_name='{self.business_name}', "
            f"status='{self.status.value if self.status else None}'"
            f")>"
        )
