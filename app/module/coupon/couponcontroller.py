
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.encoders import jsonable_encoder
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db
from app.config.env import settings
from app.shared.middleware.authmiddleware import get_current_user

from app.module.coupon.couponschema import (
    CouponCreate,
    CouponApply,
    PriceRequest,
)

from app.module.coupon.couponservice import (
    add_coupon_service,
    apply_coupon_service,
    calculate_price_service,
    delete_coupon_service,
    get_all_coupons_service,
)

router = APIRouter()


# -------------------------
# Authentication Helpers
# -------------------------

def get_claim(user: Any, key: str):
    if isinstance(user, dict):
        return user.get(key)

    return getattr(user, key, None)


def get_user_id(user: Any) -> int:
    user_id = (
        get_claim(user, "userId")
        or get_claim(user, "user_id")
        or get_claim(user, "id")
    )

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="User ID not found in authentication token",
        )

    try:
        return int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid user ID",
        )


async def require_admin(
    user: Any = Depends(get_current_user),
):
    admin_email = getattr(settings, "ADMIN_EMAIL", None)
    user_email = get_claim(user, "email")

    if (
        not admin_email
        or not user_email
        or str(user_email).strip().lower()
        != str(admin_email).strip().lower()
    ):
        raise HTTPException(
            status_code=403,
            detail="Admin access required",
        )

    return user


# -------------------------
# Create Coupon (Admin)
# POST /api/v1/coupons
# -------------------------

@router.post("", status_code=201)
async def create_coupon_controller(
    coupon_details: CouponCreate,
    db: AsyncSession = Depends(get_db),
    admin: Any = Depends(require_admin),
):
    coupon = await add_coupon_service(
        db=db,
        coupon_data=coupon_details,
    )

    return {
        "status": "success",
        "message": "Coupon created successfully",
        "data": jsonable_encoder(coupon),
    }


# -------------------------
# Get All Coupons (Admin)
# GET /api/v1/coupons?page=1&limit=50
# -------------------------

@router.get("")
async def get_all_coupon_controller(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    admin: Any = Depends(require_admin),
):
    result = await get_all_coupons_service(
        db=db,
        page=page,
        limit=limit,
    )

    return {
        "status": "success",
        "message": "Coupons fetched successfully",
        "data": jsonable_encoder(result["coupons"]),
        "pagination": jsonable_encoder(result["pagination"]),
    }


# -------------------------
# Apply Coupon (User)
# POST /api/v1/coupons/apply
# -------------------------

@router.post("/apply")
async def apply_coupon_controller(
    coupon_details: CouponApply,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    coupon = await apply_coupon_service(
        db=db,
        user_id=user_id,
        coupon_details=coupon_details,
    )

    return {
        "status": "success",
        "message": "Coupon applied successfully",
        "data": jsonable_encoder(coupon),
    }


# -------------------------
# Calculate Price (User)
# POST /api/v1/coupons/calculate-price
# -------------------------

@router.post("/calculate-price")
async def calculate_price_controller(
    input_data: PriceRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Any = Depends(get_current_user),
):
    get_user_id(current_user)

    pricing = await calculate_price_service(
        db=db,
        input_data=input_data,
    )

    return {
        "status": "success",
        "message": "Price calculated successfully",
        "data": jsonable_encoder(pricing),
    }


# -------------------------
# Delete Coupon (Admin)
# DELETE /api/v1/coupons/{coupon_id}
# -------------------------

@router.delete("/{coupon_id}")
async def delete_coupon_controller(
    coupon_id: int,
    db: AsyncSession = Depends(get_db),
    admin: Any = Depends(require_admin),
):
    coupon = await delete_coupon_service(
        db=db,
        coupon_id=coupon_id,
    )

    return {
        "status": "success",
        "message": "Coupon deactivated successfully",
        "data": jsonable_encoder(coupon),
    }
