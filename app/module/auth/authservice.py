
import hashlib
import hmac
import math
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, status

from app.config.env import settings
from app.module.auth.authschema import UserCreate, UserLogin
from app.shared.models.authmodel import LoginAttempt, User
from app.shared.models.hotelvendor import VendorStatus, Vendors
from app.shared.utlis.jwt_token import TokenPayload, generate_token
from app.shared.utlis.utlis import hash_password, verify_password
from app.shared.utlis.logger import logger


# =========================================================
# ROLE MAPPING
# =========================================================

ROLE_MAP = {
    "customer": "customer",
    "vendor": "hotel_owner",
    "hotel_owner": "hotel_owner",
    "admin": "admin",
    "staff": "staff",
}

LOGIN_FAILURE_LIMIT = 4
LOGIN_LOCKOUT_DURATION = timedelta(minutes=1)


def normalize_role(role):
    value = str(getattr(role, "value", role)).strip().lower()
    return "hotel_owner" if value in ("vendor", "hotel_owner") else value


def _login_attempt_identifier(email: str, scope: str) -> str:
    value = f"{scope}:{email.strip().lower()}".encode("utf-8")
    return hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        value,
        hashlib.sha256,
    ).hexdigest()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _login_locked_error(retry_after: int) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Too many failed login attempts. Try again in {retry_after} seconds.",
        headers={"Retry-After": str(retry_after)},
    )


async def check_login_lockout(
    db: AsyncSession,
    email: str,
    scope: str,
) -> None:
    identifier_hash = _login_attempt_identifier(email, scope)
    attempt = await db.scalar(
        select(LoginAttempt)
        .where(LoginAttempt.identifier_hash == identifier_hash)
        .with_for_update()
    )
    if attempt is None or attempt.locked_until is None:
        return

    now = _utcnow()
    if attempt.locked_until > now:
        retry_after = max(1, math.ceil((attempt.locked_until - now).total_seconds()))
        raise _login_locked_error(retry_after)

    attempt.failed_attempts = 0
    attempt.locked_until = None
    await db.commit()


def _apply_failed_attempt(attempt: LoginAttempt, now: datetime) -> int | None:
    if attempt.locked_until is not None and attempt.locked_until > now:
        return max(1, math.ceil((attempt.locked_until - now).total_seconds()))

    if attempt.locked_until is not None:
        attempt.failed_attempts = 0
        attempt.locked_until = None

    attempt.failed_attempts += 1
    if attempt.failed_attempts < LOGIN_FAILURE_LIMIT:
        return None

    attempt.locked_until = now + LOGIN_LOCKOUT_DURATION
    return math.ceil(LOGIN_LOCKOUT_DURATION.total_seconds())


async def record_failed_login(
    db: AsyncSession,
    email: str,
    scope: str,
) -> None:
    identifier_hash = _login_attempt_identifier(email, scope)
    attempt = await db.scalar(
        select(LoginAttempt)
        .where(LoginAttempt.identifier_hash == identifier_hash)
        .with_for_update()
    )
    if attempt is None:
        attempt = LoginAttempt(
            identifier_hash=identifier_hash,
            failed_attempts=0,
        )
        db.add(attempt)

    retry_after = _apply_failed_attempt(attempt, _utcnow())
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        attempt = await db.scalar(
            select(LoginAttempt)
            .where(LoginAttempt.identifier_hash == identifier_hash)
            .with_for_update()
        )
        if attempt is None:
            raise
        retry_after = _apply_failed_attempt(attempt, _utcnow())
        await db.commit()

    if retry_after is not None:
        raise _login_locked_error(retry_after)


async def clear_login_attempts(
    db: AsyncSession,
    email: str,
    scope: str,
) -> None:
    identifier_hash = _login_attempt_identifier(email, scope)
    attempt = await db.scalar(
        select(LoginAttempt).where(LoginAttempt.identifier_hash == identifier_hash)
    )
    if attempt is not None:
        await db.delete(attempt)


# =========================================================
# COMMON TOKEN GENERATION
# =========================================================

async def generate_user_tokens(user: User):

    access_payload = TokenPayload(
        userId=user.id,
        email=user.email,
        role=normalize_role(user.role),
        type="access",
    )

    access_token = await generate_token(
        access_payload,
        expires_in="30m",
    )

    refresh_payload = TokenPayload(
        userId=user.id,
        email=user.email,
        role=normalize_role(user.role),
        type="refresh",
    )

    refresh_token = await generate_token(
        refresh_payload,
        expires_in="7d",
    )

    return access_token, refresh_token


# =========================================================
# COMMON LOGIN SERVICE
# =========================================================

async def authenticate_service(
    db: AsyncSession,
    login_details: UserLogin,
    expected_role: str = None,
):

    try:
        email = str(login_details.email).strip().lower()

        user = await db.scalar(
            select(User).where(User.email == email)
        )

        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        attempt_scope = "admin" if expected_role == "admin" else "user"
        await check_login_lockout(db, email, attempt_scope)

        if not verify_password(login_details.password, user.password):
            await record_failed_login(db, email, attempt_scope)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        user_role = normalize_role(user.role)

        if expected_role == "admin":
            admin_email = (getattr(settings, "ADMIN_EMAIL", "") or "").strip().lower()
            if not admin_email:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="ADMIN_EMAIL is not configured",
                )
            if email != admin_email:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the configured admin email can sign in as admin",
                )
        elif user_role == "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Please use the admin login",
            )
        elif expected_role == "hotel_owner":
            if user_role != "hotel_owner":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Vendor login is required",
                )

        # Account status validation
        if hasattr(user, "status"):
            account_status = normalize_role(user.status)

            if account_status != "active":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Your account is inactive or blocked",
                )

        access_token, refresh_token = await generate_user_tokens(user)

        await clear_login_attempts(db, email, attempt_scope)
        user.remember_token = refresh_token

        await db.commit()

        # Explicitly reload ORM attributes
        await db.refresh(user)

        return access_token, refresh_token, user

    except HTTPException:
        raise

    except Exception:
        await db.rollback()

        logger.exception("Authentication failed")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error",
        )


# =========================================================
# USER LOGIN
# =========================================================

async def login_service(
    db: AsyncSession,
    login_details: UserLogin,
):

    return await authenticate_service(
        db=db,
        login_details=login_details,
    )


# =========================================================
# ADMIN LOGIN
# =========================================================

async def admin_login_service(
    db: AsyncSession,
    login_details: UserLogin,
):

    return await authenticate_service(
        db=db,
        login_details=login_details,
        expected_role="admin",
    )


# =========================================================
# COMMON ACCOUNT CREATION
# =========================================================

async def create_account_service(
    db: AsyncSession,
    user_details: UserCreate,
    account_role: str = "customer",
):

    try:
        email = str(user_details.email).strip().lower()
        mobile = user_details.mobile.strip()

        # Only customer and vendor registration allowed here
        if account_role not in ("customer", "hotel_owner"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid registration role",
            )

        existing_user = await db.scalar(
            select(User).where(
                or_(
                    User.email == email,
                    User.mobile == mobile,
                )
            )
        )

        if existing_user:

            if existing_user.email == email:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Email already exists",
                )

            if existing_user.mobile == mobile:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Mobile number already exists",
                )

        new_user = User(
            name=user_details.name.strip(),
            email=email,
            mobile=mobile,
            password=hash_password(user_details.password),
            role=account_role,
        )

        if account_role == "hotel_owner":
            new_user.vendor = Vendors(
                business_name=new_user.name,
                status=VendorStatus.PENDING,
                commission_rate=Decimal(
                    str(getattr(settings, "PLATFORM_FEE", 20))
                ),
            )

        db.add(new_user)

        await db.commit()

        await db.refresh(new_user)

        return new_user

    except HTTPException:
        raise

    except IntegrityError:
        await db.rollback()

        logger.exception("Registration integrity error")

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or mobile number already exists",
        )

    except Exception:
        await db.rollback()

        logger.exception("Account creation failed")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error",
        )


# =========================================================
# USER / VENDOR SIGNUP
# =========================================================

async def signup_service(
    db: AsyncSession,
    user_details: UserCreate,
):

    frontend_role = normalize_role(
        getattr(user_details, "role", "customer")
    )

    db_role = ROLE_MAP.get(frontend_role)

    if db_role not in ("customer", "hotel_owner"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid registration role",
        )

    return await create_account_service(
        db=db,
        user_details=user_details,
        account_role=db_role,
    )


# =========================================================
# ADMIN SIGNUP
# =========================================================

async def admin_signup_service(
    db: AsyncSession,
    user_details: UserCreate,
):
    # Public admin registration is disabled.
    # Use a protected first-admin setup instead.

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Public admin registration is disabled",
    )
