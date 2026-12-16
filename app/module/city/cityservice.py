
from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.models.citymodel import City
from app.shared.models.locationmodel import Location


# ============================================================
# CREATE CITY
# ============================================================

async def create_city_service(
    db: AsyncSession,
    city_input,
):
    try:
        city_name = city_input.name.strip()
        state_name = city_input.state.strip()

        existing_city = await db.scalar(
            select(City).where(
                func.lower(City.name) == city_name.lower(),
            )
        )

        if existing_city:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="City already exists",
            )

        city_data = city_input.model_dump(
            exclude_unset=True
        )

        city_data["name"] = city_name
        city_data["state"] = state_name

        if city_data.get("country"):
            city_data["country"] = city_data["country"].strip()

        city = City(**city_data)

        db.add(city)

        await db.commit()
        await db.refresh(city)

        return city

    except HTTPException:
        await db.rollback()
        raise

    except IntegrityError as exc:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="City already exists",
        ) from exc

    except Exception:
        await db.rollback()
        raise


# ============================================================
# CREATE LOCATION
# ============================================================

async def create_location_service(
    db: AsyncSession,
    location_input,
    city_id: int,
):
    try:
        if not city_id or city_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Valid city ID is required",
            )

        city = await db.get(City, city_id)

        if city is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="City not found",
            )

        if not city.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot add location to an inactive city",
            )

        location_name = location_input.name.strip()
        existing_location = await db.scalar(
            select(Location.id).where(
                Location.city_id == city_id,
                func.lower(Location.name) == location_name.lower(),
            )
        )
        if existing_location is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Location already exists in this city",
            )

        location_data = location_input.model_dump(
            exclude_unset=True
        )

        location_data.pop("created_at", None)
        location_data.pop("updated_at", None)

        # Use city_id passed by the controller/service argument
        location_data["city_id"] = city_id

        location_data["name"] = location_name

        location = Location(**location_data)

        db.add(location)

        await db.commit()
        await db.refresh(location)

        return location

    except HTTPException:
        await db.rollback()
        raise

    except IntegrityError as exc:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to create location. Check city reference and duplicate constraints.",
        ) from exc

    except Exception:
        await db.rollback()
        raise


# ============================================================
# GET ALL CITIES
# ============================================================

async def get_all_cities_service(
    db: AsyncSession,
    page: int = 1,
    limit: int = 50,
):
    if page < 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Page must be greater than zero",
        )

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Limit must be between 1 and 100",
        )

    skip = (page - 1) * limit

    result = await db.execute(
        select(City)
        .order_by(City.id.desc())
        .offset(skip)
        .limit(limit)
    )

    cities = result.scalars().all()

    total = await db.scalar(
        select(func.count(City.id))
    )

    return {
        "items": cities,
        "total": total or 0,
        "page": page,
        "limit": limit,
        "total_pages": (
            (total + limit - 1) // limit
            if total
            else 0
        ),
    }


# ============================================================
# GET LOCATIONS BY CITY
# ============================================================

async def get_locations_service(
    db: AsyncSession,
    city_id: int,
):
    if not city_id or city_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid city ID is required",
        )

    city = await db.get(City, city_id)

    if city is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="City not found",
        )

    result = await db.execute(
        select(Location)
        .where(
            Location.city_id == city_id
        )
        .order_by(Location.id.desc())
    )

    return result.scalars().all()


# ============================================================
# GET LOCATION BY ID
# ============================================================

async def get_location_by_id_service(
    db: AsyncSession,
    location_id: int,
):
    if not location_id or location_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid location ID is required",
        )

    location = await db.get(Location, location_id)

    if location is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Location not found",
        )

    return location
