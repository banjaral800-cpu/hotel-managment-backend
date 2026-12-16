
from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    BigInteger,
    JSON,
    String,
    Enum as SQLEnum,
    func,
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.authmodel import User


# NOTIFICATION CHANNEL
class NotificationChannel(str, Enum):
    WHATSAPP = "whatsapp"
    SMS = "sms"
    EMAIL = "email"
    PUSH = "push"


# NOTIFICATION STATUS
class NotificationStatus(str, Enum):
    SENT = "sent"
    FAILED = "failed"
    PENDING = "pending"


class NotificationsLog(Base):
    __tablename__ = "notifications_logs"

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
        back_populates="notifications_logs",
    )

    # CHANNEL
    channel: Mapped[NotificationChannel] = mapped_column(
        SQLEnum(
            NotificationChannel,
            values_callable=lambda e: [item.value for item in e],
            name="notification_channel",
        ),
        default=NotificationChannel.WHATSAPP,
        nullable=False,
        index=True,
    )

    # NOTIFICATION TYPE
    type: Mapped[str] = mapped_column(
        String(80),
        nullable=False,
    )

    # PAYLOAD
    payload: Mapped[dict[str, Any] | None] = mapped_column(
        JSON,
        nullable=True,
    )

    # STATUS
    status: Mapped[NotificationStatus] = mapped_column(
        SQLEnum(
            NotificationStatus,
            values_callable=lambda e: [item.value for item in e],
            name="notification_status",
        ),
        default=NotificationStatus.PENDING,
        nullable=False,
        index=True,
    )

    # SENT AT
    sent_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # TIMESTAMP
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return (
            f"<NotificationsLog("
            f"id={self.id}, "
            f"user_id={self.user_id}, "
            f"channel='{self.channel.value if self.channel else None}', "
            f"type='{self.type}', "
            f"status='{self.status.value if self.status else None}'"
            f")>"
        )
