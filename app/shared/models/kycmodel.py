
from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Enum as SQLEnum,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.authmodel import User
    from app.shared.models.hotelvendor import Vendors


# KYC DOCUMENT TYPE
class KYCDocumentType(str, Enum):
    AADHAR = "aadhar"
    DRIVING_LICENSE = "driving_license"
    PASSPORT = "passport"


# KYC REVIEW STATUS
class KYCReviewStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class KycDocument(Base):
    __tablename__ = "kyc_documents"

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
        index=True,
    )

    user: Mapped["User"] = relationship(
        "User",
        back_populates="kyc_documents",
    )

    # VENDOR
    vendor_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("vendors.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    vendor: Mapped["Vendors | None"] = relationship(
        "Vendors",
    )

    # DOCUMENT TYPE
    type: Mapped[KYCDocumentType] = mapped_column(
        SQLEnum(
            KYCDocumentType,
            values_callable=lambda e: [item.value for item in e],
            name="kyc_document_type",
        ),
        nullable=False,
        index=True,
    )

    # DOCUMENT FILES
    front_url: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    back_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    doc_number: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
    )

    # REVIEW STATUS
    status: Mapped[KYCReviewStatus] = mapped_column(
        SQLEnum(
            KYCReviewStatus,
            values_callable=lambda e: [item.value for item in e],
            name="kyc_review_status",
        ),
        default=KYCReviewStatus.PENDING,
        nullable=False,
        index=True,
    )

    # REVIEW DETAILS
    reviewed_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("admins.id", ondelete="SET NULL"),
        nullable=True,
    )

    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    rejection_reason: Mapped[str | None] = mapped_column(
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
            f"<KycDocument("
            f"id={self.id}, "
            f"user_id={self.user_id}, "
            f"type='{self.type.value if self.type else None}', "
            f"status='{self.status.value if self.status else None}'"
            f")>"
        )
