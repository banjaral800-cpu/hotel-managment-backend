
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config.db import Base


if TYPE_CHECKING:
    from app.shared.models.locationmodel import Location
    from app.shared.models.roomimagemodel import Hotel


class City(Base):
    __tablename__ = "cities"

    # PRIMARY KEY
    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # CITY INFORMATION
    name: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        nullable=False,
        index=True,
    )

    state: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    country: Mapped[str] = mapped_column(
        String(100),
        default="India",
        nullable=False,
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

    # CITY → LOCATIONS
    locations: Mapped[list["Location"]] = relationship(
        "Location",
        back_populates="city",
    )

    # CITY → HOTELS
    hotels: Mapped[list["Hotel"]] = relationship(
        "Hotel",
        back_populates="city",
    )

    def __repr__(self) -> str:
        return (
            f"<City("
            f"id={self.id}, "
            f"name='{self.name}', "
            f"state='{self.state}', "
            f"country='{self.country}', "
            f"is_active={self.is_active}"
            f")>"
        )
