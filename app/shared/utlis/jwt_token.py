
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from jose import JWTError, jwt
from pydantic import BaseModel

from app.config.env import settings


class TokenPayload(BaseModel):
    userId: Optional[int] = None
    vendorId: Optional[int] = None
    id: Optional[int] = None
    email: Optional[str] = None
    name: Optional[str] = None
    role: Optional[str] = None
    type: Optional[str] = None
    minutes: int = 30


JWT_SECRET = settings.JWT_SECRET
JWT_ALGORITHM = settings.JWT_ALOGORITHM


def expiration_seconds(value: str | int) -> int:
    if isinstance(value, int):
        return value

    value = str(value).strip().lower()

    if not value:
        raise ValueError("JWT expiration value is empty")

    if value.isdigit():
        return int(value)

    number_part = value[:-1]
    unit = value[-1]

    if not number_part.isdigit():
        raise ValueError(f"Invalid JWT expiration: {value}")

    number = int(number_part)

    units = {
        "s": 1,
        "m": 60,
        "h": 3600,
        "d": 86400,
        "w": 604800,
    }

    if unit not in units:
        raise ValueError(f"Invalid JWT expiration: {value}")

    return number * units[unit]


async def generate_token(
    payload: TokenPayload | dict[str, Any],
    expires_in: str | int | None = None,
) -> str:

    now = datetime.now(timezone.utc)

    # Convert Pydantic model into dictionary
    if isinstance(payload, BaseModel):
        token_payload = payload.model_dump(exclude_none=True)
    elif isinstance(payload, dict):
        token_payload = {
            key: value
            for key, value in payload.items()
            if value is not None
        }
    else:
        raise TypeError(
            "payload must be TokenPayload or dict"
        )

    # Expiry
    expire_value = (
        expires_in
        or getattr(settings, "JWT_EXPIRE", None)
        or "30m"
    )

    expire_seconds = expiration_seconds(expire_value)

    token_payload["iat"] = int(now.timestamp())
    token_payload["exp"] = int(
        (now + timedelta(seconds=expire_seconds)).timestamp()
    )

    return jwt.encode(
        token_payload,
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )


async def verify_token(
    token: str,
) -> Optional[dict[str, Any]]:

    try:
        decoded = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
        )
        return decoded

    except JWTError:
        return None

    except Exception:
        return None


async def verify_jwt(
    token: str,
) -> Optional[dict[str, Any]]:

    return await verify_token(token)
