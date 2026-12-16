
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.hotelvendor import Vendors
    from app.shared.models.citymodel import City
    from app.shared.models.locationmodel import Location
    from app.shared.models.roommodel import Room
    from app.shared.models.hotelimagemodel import HotelImage
    from app.shared.models.hotelbookingmodel import Booking


class Hotel(Base):
    __tablename__ = "hotels"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # VENDOR
    vendor_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("vendors.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    vendor: Mapped["Vendors"] = relationship(
        "Vendors",
        back_populates="hotels",
    )

    # CITY
    city_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("cities.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    city: Mapped["City"] = relationship(
        "City",
        back_populates="hotels",
    )

    # LOCATION
    location_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("locations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    location: Mapped["Location"] = relationship(
        "Location",
        back_populates="hotels",
    )

    # HOTEL INFORMATION
    name: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
        index=True,
    )

    slug: Mapped[str] = mapped_column(
        String(220),
        unique=True,
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    address: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    contact_number: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    star_rating: Mapped[int] = mapped_column(
        Integer,
        default=3,
        nullable=False,
    )

    price_per_night: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 2),
        nullable=True,
    )

    # STATUS
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
        index=True,
    )

    is_featured: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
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

    hotel_images: Mapped[list["HotelImage"]] = relationship(
        "HotelImage",
        back_populates="hotel",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # HOTEL → ROOMS
    rooms: Mapped[list["Room"]] = relationship(
        "Room",
        back_populates="hotel",
    )

    # HOTEL → BOOKINGS
    bookings: Mapped[list["Booking"]] = relationship(
        "Booking",
        back_populates="hotel",
    )

    def __repr__(self) -> str:
        return (
            f"<Hotel("
            f"id={self.id}, "
            f"name='{self.name}', "
            f"vendor_id={self.vendor_id}"
            f")>"
        )
