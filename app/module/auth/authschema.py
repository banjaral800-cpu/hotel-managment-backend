
from datetime import datetime

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_serializer,
    field_validator,
    ConfigDict,
)


class UserBase(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=100)
    mobile: str = Field(..., min_length=10, max_length=10)


class UserCreate(UserBase):
    role: str = "customer"
    password: str = Field(
        ...,
        min_length=6,
        max_length=128,
        examples=["password123"],
    )

    @field_validator("password")
    @classmethod
    def validate_password(cls, password: str) -> str:
        password = password.strip()

        if not any(char.isdigit() for char in password):
            raise ValueError(
                "Password must contain at least one number"
            )

        return password

    @field_validator("name")
    @classmethod
    def validate_name(cls, name: str) -> str:
        name = name.strip()

        if len(name) < 2:
            raise ValueError("Name must contain at least 2 characters")

        if not all(char.isalpha() or char.isspace() for char in name):
            raise ValueError("Name must contain only letters and spaces")

        return name

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, mobile: str) -> str:
        mobile = mobile.strip()

        if not mobile.isdigit():
            raise ValueError("Mobile number must contain only digits")

        if len(mobile) != 10:
            raise ValueError("Mobile number must be exactly 10 digits")

        return mobile


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(
        ...,
        min_length=6,
        examples=["password123"],
    )


class UserResponse(BaseModel):
    id: int
    uuid: str
    name: str
    email: EmailStr
    mobile: str
    role: str
    avatar: str | None = None
    created_at: datetime
    updated_at: datetime

    @field_serializer("created_at", "updated_at")
    def serialize_datetime(self, value: datetime) -> str:
        return value.strftime("%Y-%m-%d %H:%M:%S")

    model_config = ConfigDict(from_attributes=True)
