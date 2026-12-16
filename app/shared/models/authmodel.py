
import uuid
from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import (
    DateTime,
    Integer,
    String,
    Text,
    Enum as SqlEnum,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.hotelbookingmodel import Booking
    from app.shared.models.hotelvendor import Vendors
    from app.shared.models.kycmodel import KycDocument
    from app.shared.models.notifactionmodel import NotificationsLog


class UserStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    BLOCKED = "blocked"


class KYCStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class UserRole(str, Enum):
    ADMIN = "admin"
    HOTEL_OWNER = "hotel_owner"
    STAFF = "staff"
    CUSTOMER = "customer"


class User(Base):
    __tablename__ = "users"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    uuid: Mapped[str] = mapped_column(
        String(36),
        unique=True,
        nullable=False,
        default=lambda: str(uuid.uuid4()),
        index=True,
    )

    # BASIC INFORMATION
    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(150),
        unique=True,
        nullable=False,
        index=True,
    )

    mobile: Mapped[str] = mapped_column(
        String(15),
        unique=True,
        nullable=False,
        index=True,
    )

    password: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # ROLE
    role: Mapped[UserRole] = mapped_column(
        SqlEnum(
            UserRole,
            values_callable=lambda enum: [item.value for item in enum],
            name="user_role",
        ),
        default=UserRole.CUSTOMER,
        nullable=False,
    )

    # VERIFICATION
    mobile_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    email_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # STATUS
    status: Mapped[UserStatus] = mapped_column(
        SqlEnum(
            UserStatus,
            values_callable=lambda enum: [item.value for item in enum],
            name="user_status",
        ),
        default=UserStatus.ACTIVE,
        nullable=False,
    )

    kyc_status: Mapped[KYCStatus] = mapped_column(
        SqlEnum(
            KYCStatus,
            values_callable=lambda enum: [item.value for item in enum],
            name="kyc_status",
        ),
        default=KYCStatus.PENDING,
        nullable=False,
    )

    # PROFILE
    avatar: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    remember_token: Mapped[str | None] = mapped_column(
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

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # RELATIONSHIPS
    bookings: Mapped[list["Booking"]] = relationship(
        "Booking",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    vendor: Mapped["Vendors | None"] = relationship(
        "Vendors",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )

    kyc_documents: Mapped[list["KycDocument"]] = relationship(
        "KycDocument",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    notifications_logs: Mapped[list["NotificationsLog"]] = relationship(
        "NotificationsLog",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return (
            f"<User(id={self.id}, "
            f"email='{self.email}', "
            f"name='{self.name}', "
            f"role='{self.role}')>"
        )


class LoginAttempt(Base):
    __tablename__ = "login_attempts"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    identifier_hash: Mapped[str] = mapped_column(
        String(64),
        unique=True,
        index=True,
        nullable=False,
    )

    failed_attempts: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    locked_until: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )
