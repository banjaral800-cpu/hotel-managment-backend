
import uuid

from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    BigInteger,
    Boolean,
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
    from app.shared.models.hotelmodel import Hotel
    from app.shared.models.roomimagemodel import RoomImage
    from app.shared.models.hotelbookingmodel import Booking


# ==========================================================
# ROOM TYPE
# ==========================================================

class RoomType(str, Enum):
    SINGLE = "single"
    DOUBLE = "double"
    DELUXE = "deluxe"
    SUITE = "suite"
    FAMILY = "family"
    PRESIDENTIAL = "presidential"


# ==========================================================
# ROOM STATUS
# ==========================================================

class RoomStatus(str, Enum):
    AVAILABLE = "available"
    BOOKED = "booked"
    MAINTENANCE = "maintenance"
    INACTIVE = "inactive"


# ==========================================================
# BED TYPE
# ==========================================================

class BedType(str, Enum):
    SINGLE = "single"
    DOUBLE = "double"
    QUEEN = "queen"
    KING = "king"
    TWIN = "twin"


# ==========================================================
# ROOM MODEL
# ==========================================================

class Room(Base):

    __tablename__ = "rooms"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # UUID
    uuid: Mapped[str] = mapped_column(
        String(36),
        unique=True,
        nullable=False,
        index=True,
        default=lambda: str(uuid.uuid4()),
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
        back_populates="rooms",
    )

    # ROOM INFORMATION
    room_number: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    room_type: Mapped[RoomType] = mapped_column(
        SQLEnum(
            RoomType,
            values_callable=lambda e: [item.value for item in e],
            name="room_type",
        ),
        default=RoomType.SINGLE,
        nullable=False,
        index=True,
    )

    # BED DETAILS
    bed_type: Mapped[BedType] = mapped_column(
        SQLEnum(
            BedType,
            values_callable=lambda e: [item.value for item in e],
            name="bed_type",
        ),
        default=BedType.DOUBLE,
        nullable=False,
    )

    total_beds: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False,
    )

    capacity: Mapped[int] = mapped_column(
        Integer,
        default=2,
        nullable=False,
    )

    total_rooms: Mapped[int] = mapped_column(
        Integer,
        default=1,
        server_default="1",
        nullable=False,
    )

    # ROOM PRICE
    price_per_night: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    extra_bed_price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        default=Decimal("0.00"),
        nullable=False,
    )

    # ROOM SIZE
    area: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 2),
        nullable=True,
    )

    # ROOM STATUS
    status: Mapped[RoomStatus] = mapped_column(
        SQLEnum(
            RoomStatus,
            values_callable=lambda e: [item.value for item in e],
            name="room_status",
        ),
        default=RoomStatus.AVAILABLE,
        nullable=False,
        index=True,
    )

    # AMENITIES
    amenities: Mapped[dict[str, Any] | list | None] = mapped_column(
        JSON,
        nullable=True,
    )

    # FEATURED
    is_featured: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        index=True,
    )

    # FLOOR
    floor_number: Mapped[int | None] = mapped_column(
        Integer,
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

    # ROOM IMAGES
    room_images: Mapped[list["RoomImage"]] = relationship(
        "RoomImage",
        back_populates="room",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # BOOKINGS
    bookings: Mapped[list["Booking"]] = relationship(
        "Booking",
        back_populates="room",
    )

    # REPR
    def __repr__(self) -> str:
        return (
            f"<Room("
            f"id={self.id}, "
            f"uuid='{self.uuid}', "
            f"hotel_id={self.hotel_id}, "
            f"room_number='{self.room_number}', "
            f"name='{self.name}', "
            f"status='{self.status.value if self.status else None}'"
            f")>"
        )
