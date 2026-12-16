from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.models.notifactionmodel import (
    NotificationChannel,
    NotificationStatus,
    NotificationsLog,
)


def add_customer_notification(
    db: AsyncSession,
    user_id: int,
    notification_type: str,
    title: str,
    message: str,
    booking_id: int | None = None,
) -> None:
    payload: dict[str, Any] = {
        "title": title,
        "message": message,
        "read": False,
    }
    if booking_id is not None:
        payload["booking_id"] = booking_id

    db.add(
        NotificationsLog(
            user_id=user_id,
            channel=NotificationChannel.PUSH,
            type=notification_type,
            payload=payload,
            status=NotificationStatus.SENT,
            sent_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
    )
