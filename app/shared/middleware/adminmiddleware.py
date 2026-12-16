from typing import Any

from fastapi import Depends, HTTPException, status

from app.config.env import settings
from app.shared.middleware.authmiddleware import user_auth


async def require_admin_auth(
    current_user: Any = Depends(user_auth),
):
    """
    Admin authentication using ADMIN_EMAIL.

    users table mein role column nahi hai,
    isliye admin access email ke basis par verify kiya ja raha hai.
    """

    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    # JWT payload dict/object dono support karega
    if isinstance(current_user, dict):
        user_email = current_user.get("email")
    else:
        user_email = getattr(current_user, "email", None)

    if not user_email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin email is missing",
        )

    admin_email = getattr(settings, "ADMIN_EMAIL", None)

    if not admin_email:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="ADMIN_EMAIL is not configured",
        )

    if user_email.strip().lower() != admin_email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin email is not correct",
        )

    return current_user