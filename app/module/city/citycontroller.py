
import logging
from typing import Any

from fastapi import (
    APIRouter,
    Query,
    Depends,
    Request,
    status,
    HTTPException,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.config.db import get_db

from app.module.city.cityschema import (
    CreateCityInput,
    CreateLocationInput,
    CityResponse,
    LocationResponse,
)

from app.module.city.cityservice import (
    create_city_service,
    create_location_service,
    get_all_cities_service,
    get_locations_service,
)

from app.shared.middleware.adminmiddleware import require_admin_auth
from app.shared.middleware.authmiddleware import get_current_user
from app.shared.middleware.rate_limit import limiter


# ============================================================
# ROUTER
# ============================================================

router = APIRouter()


async def require_city_writer(
    current_user: Any = Depends(get_current_user),
):
    role = (
        current_user.get("role")
        if isinstance(current_user, dict)
        else getattr(current_user, "role", None)
    )
    if role == "customer":
        return current_user
    if role == "admin":
        return await require_admin_auth(current_user)
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only customers and admins can add city data",
    )


# ============================================================
# COMMON RESPONSE
# ============================================================

def success_response(
    message: str,
    data: Any = None,
):
    return {
        "status": "success",
        "message": message,
        "data": data,
    }


# ============================================================
# CREATE CITY - CUSTOMER OR ADMIN
# POST /cities
# ============================================================

@router.post(
    "/cities",
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("5/minute")
async def create_city_controller(
    request: Request,
    city_input: CreateCityInput,
    db: AsyncSession = Depends(get_db),
    city_writer: Any = Depends(require_city_writer),
):
    try:
        if city_writer.get("role") == "customer":
            city_input = city_input.model_copy(update={"is_active": True})

        city = await create_city_service(
            db=db,
            city_input=city_input,
        )

        return success_response(
            message="City created successfully",
            data=CityResponse.model_validate(city),
        )

    except HTTPException:
        raise

    except Exception as error:
        logging.exception("CREATE CITY FAILED")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create city",
        ) from error


# ============================================================
# CREATE LOCATION - CUSTOMER OR ADMIN
# POST /cities/{city_id}/locations
# ============================================================

@router.post(
    "/cities/{city_id}/locations",
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
async def create_location_controller(
    request: Request,
    city_id: int,
    location_input: CreateLocationInput,
    db: AsyncSession = Depends(get_db),
    city_writer: Any = Depends(require_city_writer),
):
    try:
        if city_writer.get("role") == "customer":
            location_input = location_input.model_copy(update={"is_active": True})

        if city_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Valid city ID is required",
            )

        # Prevent conflicting city IDs in URL and request body
        if location_input.city_id != city_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="City ID in URL and request body must match",
            )

        location = await create_location_service(
            db=db,
            location_input=location_input,
            city_id=city_id,
        )

        return success_response(
            message="Location created successfully",
            data=LocationResponse.model_validate(location),
        )

    except HTTPException:
        raise

    except Exception as error:
        logging.exception("CREATE LOCATION FAILED")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create location",
        ) from error


# ============================================================
# GET ALL CITIES
# GET /cities?page=1&limit=50
# ============================================================

@router.get("/cities")
async def get_cities_controller(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    try:
        result = await get_all_cities_service(
            db=db,
            page=page,
            limit=limit,
        )

        city_data = [
            CityResponse.model_validate(city)
            for city in result["items"]
        ]

        return success_response(
            message="Cities retrieved successfully",
            data={
                "items": city_data,
                "total": result["total"],
                "page": result["page"],
                "limit": result["limit"],
                "total_pages": result["total_pages"],
            },
        )

    except HTTPException:
        raise

    except Exception as error:
        logging.exception("GET CITIES FAILED")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve cities",
        ) from error


# ============================================================
# GET LOCATIONS BY CITY
# GET /cities/{city_id}/locations
# ============================================================

@router.get("/cities/{city_id}/locations")
async def get_location_controller(
    city_id: int,
    db: AsyncSession = Depends(get_db),
):
    try:
        if city_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Valid city ID is required",
            )

        locations = await get_locations_service(
            db=db,
            city_id=city_id,
        )

        location_data = [
            LocationResponse.model_validate(location)
            for location in locations
        ]

        return success_response(
            message="Locations retrieved successfully",
            data=location_data,
        )

    except HTTPException:
        raise

    except Exception as error:
        logging.exception("GET LOCATIONS FAILED")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve locations",
        ) from error
