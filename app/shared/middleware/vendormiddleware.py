from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db
from app.shared.models.hotelvendor import Vendors
from app.shared.utlis.jwt_token import verify_jwt


bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_vendor(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:

    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header is required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials.strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bearer token is required",
        )

    decoded = await verify_jwt(token)

    if not decoded:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    if decoded.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token is required",
        )

    user_id = (
        decoded.get("userId")
        or decoded.get("user_id")
        or decoded.get("id")
    )

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload: userId missing",
        )

    if str(decoded.get("role", "")).lower() != "hotel_owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vendor login is required",
        )

    result = await db.execute(
        select(Vendors).where(
            Vendors.user_id == int(user_id)
        )
    )

    vendor = result.scalar_one_or_none()

    if vendor is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Vendor account not found for user_id={user_id}",
        )

    vendor_status = (
        vendor.status.value
        if hasattr(vendor.status, "value")
        else str(vendor.status)
    )

    if vendor_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Vendor account is not approved. "
                f"Current status: {vendor_status}"
            ),
        )

    decoded["vendorId"] = vendor.id
    decoded["vendor_id"] = vendor.id

    return decoded