import math
import secrets
from datetime import datetime

from passlib.context import CryptContext

from app.shared.utlis.cloundinary import upload_to_cloudinary

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)


def generate_booking_number() -> str:
    return f"RN{secrets.token_hex(8).upper()}"


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def calculate_total_days(
    start_date: datetime,
    end_date: datetime,
) -> int:
    """Calculate billable days, rounding partial days upward."""

    if start_date.tzinfo is None and end_date.tzinfo is not None:
        start_date = start_date.replace(tzinfo=end_date.tzinfo)
    elif start_date.tzinfo is not None and end_date.tzinfo is None:
        end_date = end_date.replace(tzinfo=start_date.tzinfo)

    difference = (end_date - start_date).total_seconds()

    if difference <= 0:
        return 0

    return math.ceil(difference / 86400)


# Backward-compatible aliases
generateBookingNumber = generate_booking_number
calculateTotalDays = calculate_total_days
uploadToCloudinary = upload_to_cloudinary