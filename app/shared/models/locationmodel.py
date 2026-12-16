
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
    func,
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.citymodel import City
    from app.shared.models.roommodel import Room


class Location(Base):
    __tablename__ = "locations"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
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
        back_populates="locations",
    )

    # LOCATION DETAILS
    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    address: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    lat: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 7),
        nullable=True,
    )

    lng: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 7),
        nullable=True,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
        index=True,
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

    # LOCATION → HOTELS
    hotels: Mapped[list["Hotel"]] = relationship(
        "Hotel",
        back_populates="location",
    )

    def __repr__(self) -> str:
        return (
            f"<Location("
            f"id={self.id}, "
            f"city_id={self.city_id}, "
            f"name='{self.name}', "
            f"is_active={self.is_active}"
            f")>"
        )
