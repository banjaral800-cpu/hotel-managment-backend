
import hmac

from fastapi import APIRouter, Depends, Request, HTTPException, status
from fastapi.responses import JSONResponse

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from jose import jwt, JWTError

from app.config.db import get_db
from app.config.env import settings

from app.module.auth.authschema import (
    UserCreate,
    UserResponse,
    UserLogin,
)

from app.module.auth.authservice import (
    admin_signup_service,
    signup_service,
    login_service,
    generate_user_tokens,
    check_login_lockout,
    clear_login_attempts,
    record_failed_login,
)

from app.shared.models.authmodel import User
from app.shared.models.adminmodel import Admin

from app.shared.utlis.jwt_token import generate_token
from app.shared.utlis.response import ApiResponse, TokenPayload

from app.shared.middleware.rate_limit import limiter
from app.shared.middleware.authmiddleware import get_current_user


auth = APIRouter()


# ============================================================
# COMMON SUCCESS RESPONSE
# ============================================================

def success_response(
    message: str,
    data=None,
    access_token=None,
    refresh_token=None,
    status_code=status.HTTP_200_OK,
):
    response = ApiResponse(
        success=True,
        message=message,
        access_token=access_token,
        refresh_token=refresh_token,
        data=data,
    )

    return JSONResponse(
        status_code=status_code,
        content=response.model_dump(
            exclude_none=True,
            mode="json",
        ),
    )


# ============================================================
# SAFE USER SERIALIZATION
# ============================================================

async def serialize_user(
    db: AsyncSession,
    user: User,
):
    await db.refresh(user)

    user_data = UserResponse.model_validate(user)

    return user_data.model_dump(
        mode="json",
        exclude={
            "password",
            "remember_token",
        },
    )


# ============================================================
# USER LOGIN
# ============================================================

@auth.post("/login", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
async def login(
    request: Request,
    user_details: UserLogin,
    db: AsyncSession = Depends(get_db),
):
    access_token, refresh_token, user = await login_service(
        db=db,
        login_details=user_details,
    )

    user_data = await serialize_user(db, user)

    return success_response(
        message="Login successful",
        data=user_data,
        access_token=access_token,
        refresh_token=refresh_token,
    )


# ============================================================
# ADMIN LOGIN
# ============================================================

@auth.post("/admin/login", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
async def admin_login(
    request: Request,
    user_details: UserLogin,
    db: AsyncSession = Depends(get_db),
):
    configured_email = str(
        settings.ADMIN_EMAIL or ""
    ).strip().lower()

    configured_password = settings.ADMIN_PASSWORD or ""

    submitted_email = str(
        user_details.email
    ).strip().lower()

    if not configured_email or not configured_password:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="ADMIN_EMAIL and ADMIN_PASSWORD must be configured",
        )

    await check_login_lockout(db, configured_email, "admin")

    if (
        submitted_email != configured_email
        or not hmac.compare_digest(
            user_details.password,
            configured_password,
        )
    ):
        if submitted_email == configured_email:
            await record_failed_login(db, configured_email, "admin")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin email or password",
        )

    await clear_login_attempts(db, configured_email, "admin")
    await db.commit()

    admin_record = await db.scalar(
        select(Admin).where(
            Admin.email == configured_email
        )
    )

    admin_id = admin_record.id if admin_record else 1

    admin_name = (
        admin_record.name
        if admin_record
        else configured_email.split("@", 1)[0]
    )

    # Access token
    admin_payload = TokenPayload(
        id=admin_id,
        email=configured_email,
        name=admin_name,
        role="admin",
        type="access",
        minutes=30,
    )

    access_token = await generate_token(
        admin_payload,
        expires_in="30m",
    )

    # Refresh token
    refresh_payload = admin_payload.model_copy(
        update={
            "type": "refresh",
            "minutes": 10080,
        }
    )

    refresh_token = await generate_token(
        refresh_payload,
        expires_in="7d",
    )

    admin_data = {
        "id": admin_id,
        "name": admin_name,
        "email": configured_email,
        "mobile": "",
        "role": "admin",
    }

    return success_response(
        message="Admin login successful",
        data=admin_data,
        access_token=access_token,
        refresh_token=refresh_token,
    )


# ============================================================
# ADMIN SIGNUP
# ============================================================

@auth.post("/admin/signup", status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def admin_signup(
    request: Request,
    user_details: UserCreate,
    db: AsyncSession = Depends(get_db),
):
    admin = await admin_signup_service(
        db=db,
        user_details=user_details,
    )

    admin_data = await serialize_user(
        db,
        admin,
    )

    return success_response(
        message="Admin account created successfully",
        data=admin_data,
        status_code=status.HTTP_201_CREATED,
    )


# ============================================================
# USER REGISTER
# ============================================================

@auth.post("/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def signup(
    request: Request,
    user_details: UserCreate,
    db: AsyncSession = Depends(get_db),
):
    user = await signup_service(
        db=db,
        user_details=user_details,
    )

    access_token, refresh_token = await generate_user_tokens(user)

    user.remember_token = refresh_token

    await db.commit()
    await db.refresh(user)

    user_data = await serialize_user(
        db,
        user,
    )

    return success_response(
        message="User registered successfully",
        data=user_data,
        access_token=access_token,
        refresh_token=refresh_token,
        status_code=status.HTTP_201_CREATED,
    )


# ============================================================
# CURRENT USER DETAILS
# ============================================================

@auth.get("/me")
async def current_user_details(
    request: Request,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = (
        current_user.get("id")
        or current_user.get("userId")
        or current_user.get("user_id")
    )

    user_email = str(
        current_user.get("email", "")
    ).strip().lower()

    configured_admin_email = str(
        settings.ADMIN_EMAIL or ""
    ).strip().lower()

    # Admin check
    if (
        current_user.get("role") == "admin"
        and user_email == configured_admin_email
    ):
        return {
            "user": {
                "id": user_id,
                "name": current_user.get("name")
                or user_email.split("@", 1)[0],
                "email": current_user.get("email"),
                "mobile": "",
                "role": "admin",
            },
            "token": request.headers.get(
                "Authorization", ""
            ).removeprefix("Bearer ").strip(),
        }

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User ID missing from token",
        )

    try:
        user_id = int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user ID",
        )

    user = await db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    authorization = request.headers.get(
        "Authorization", ""
    )

    token = authorization.removeprefix(
        "Bearer "
    ).strip()

    user_data = await serialize_user(
        db,
        user,
    )

    user_role = (
        "admin"
        if str(user.email).strip().lower()
        == configured_admin_email
        else getattr(user.role, "value", user.role)
    )

    return {
        "user": {
            **user_data,
            "role": user_role,
        },
        "token": token,
    }


# ============================================================
# REFRESH ACCESS TOKEN
# ============================================================

@auth.post("/refresh", status_code=status.HTTP_200_OK)
@limiter.limit("10/minute")
async def refresh_access_token(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    authorization = request.headers.get(
        "Authorization", ""
    )

    # Check Authorization header
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is missing",
        )

    token = authorization.split(
        " ", 1
    )[1].strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is missing",
        )

    # Decode JWT
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALOGORITHM],
        )

    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    # Validate token type
    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    # ========================================================
    # ADMIN REFRESH
    # ========================================================

    configured_admin_email = str(
        settings.ADMIN_EMAIL or ""
    ).strip().lower()

    token_email = str(
        payload.get("email") or ""
    ).strip().lower()

    if (
        payload.get("role") == "admin"
        and token_email == configured_admin_email
    ):
        admin_id = (
            payload.get("id")
            or payload.get("userId")
        )

        if admin_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid admin refresh token",
            )

        admin_access_payload = TokenPayload(
            id=admin_id,
            email=payload.get("email"),
            name=payload.get("name"),
            role="admin",
            type="access",
            minutes=30,
        )

        access_token = await generate_token(
            admin_access_payload,
            expires_in="30m",
        )

        return success_response(
            message="Admin access token refreshed successfully",
            access_token=access_token,
        )

    # ========================================================
    # USER / VENDOR REFRESH
    # ========================================================

    user_id = (
        payload.get("id")
        or payload.get("userId")
    )

    email = payload.get("email")

    if user_id is None or not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token payload",
        )

    try:
        user_id = int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user ID in refresh token",
        )

    # Get user from database
    user = await db.get(
        User,
        user_id,
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    # Validate email
    if (
        str(user.email).strip().lower()
        != str(email).strip().lower()
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user token",
        )

    # Validate stored refresh token
    if (
        not user.remember_token
        or not hmac.compare_digest(
            user.remember_token,
            token,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked",
        )

    # Generate new tokens
    access_token, refresh_token = await generate_user_tokens(
        user
    )

    # Save new refresh token
    user.remember_token = refresh_token

    await db.commit()
    await db.refresh(user)

    return success_response(
        message="Access token refreshed successfully",
        access_token=access_token,
        refresh_token=refresh_token,
    )
