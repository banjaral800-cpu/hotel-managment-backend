
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


# ============================================================
# CITY RESPONSE
# ============================================================

class City(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    state: str
    country: str
    is_active: bool

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


# ============================================================
# CREATE CITY
# ============================================================

class CreateCityInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    country: str = Field(default="India", min_length=2, max_length=100)
    is_active: bool = True

    @field_validator("name", "state", "country")
    @classmethod
    def strip_city_fields(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Value must contain at least 2 non-whitespace characters")
        return value


# ============================================================
# UPDATE CITY
# ============================================================

class UpdateCityInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = Field(
        default=None,
        min_length=2,
        max_length=150,
    )

    state: Optional[str] = Field(
        default=None,
        min_length=2,
        max_length=150,
    )

    country: Optional[str] = Field(
        default=None,
        min_length=2,
        max_length=100,
    )

    is_active: Optional[bool] = None


# ============================================================
# CREATE LOCATION
# ============================================================

class CreateLocationInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    city_id: int = Field(..., gt=0)

    name: str = Field(
        ...,
        min_length=2,
        max_length=150,
    )

    address: Optional[str] = Field(
        default=None,
        max_length=500,
    )

    lat: Optional[Decimal] = Field(
        default=None,
        ge=Decimal("-90"),
        le=Decimal("90"),
    )

    lng: Optional[Decimal] = Field(
        default=None,
        ge=Decimal("-180"),
        le=Decimal("180"),
    )

    is_active: bool = True

    @field_validator("name")
    @classmethod
    def strip_location_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Location name must contain at least 2 non-whitespace characters")
        return value

    @field_validator("address")
    @classmethod
    def strip_location_address(cls, value: Optional[str]) -> Optional[str]:
        return value.strip() if value else value


# ============================================================
# UPDATE LOCATION
# ============================================================

class UpdateLocationInput(BaseModel):

    model_config = ConfigDict(extra="forbid")

    city_id: Optional[int] = Field(
        default=None,
        gt=0,
    )

    name: Optional[str] = Field(
        default=None,
        min_length=2,
        max_length=150,
    )

    address: Optional[str] = Field(
        default=None,
        max_length=500,
    )

    lat: Optional[Decimal] = Field(
        default=None,
        ge=Decimal("-90"),
        le=Decimal("90"),
    )

    lng: Optional[Decimal] = Field(
        default=None,
        ge=Decimal("-180"),
        le=Decimal("180"),
    )

    is_active: Optional[bool] = None


# ============================================================
# CITY RESPONSE
# ============================================================

class CityResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    state: str
    country: str
    is_active: bool

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


# ============================================================
# LOCATION RESPONSE
# ============================================================

class LocationResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    city_id: int
    name: str

    address: Optional[str] = None
    lat: Optional[Decimal] = None
    lng: Optional[Decimal] = None

    is_active: bool

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
