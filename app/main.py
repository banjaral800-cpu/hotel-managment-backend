
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.router.api import router as main_router

from app.config.db import (
    Base,
    check_db_connection,
    engine,
)

from app.config.env import settings

from app.shared.middleware.rate_limit import (
    _rate_limit_exceeded_handle,
)

# ==========================================================
# IMPORT ALL HOTEL MANAGEMENT MODELS
# ==========================================================

from app.shared.models.authmodel import User
from app.shared.models.adminmodel import Admin
from app.shared.models.hotelvendor import Vendors

from app.shared.models.citymodel import City
from app.shared.models.locationmodel import Location

from app.shared.models.hotelmodel import Hotel
from app.shared.models.hotelimagemodel import HotelImage
from app.shared.models.roommodel import Room
from app.shared.models.roomimagemodel import RoomImage

from app.shared.models.hotelbookingmodel import Booking

from app.shared.models.couponmodel import Coupon
from app.shared.models.couponusagesmodel import CouponUsage

from app.shared.models.kycmodel import KycDocument

from app.shared.models.notifactionmodel import NotificationsLog
from app.shared.models.transcationmodel import Transaction


# ==========================================================
# FASTAPI APPLICATION
# ==========================================================

app = FastAPI(
    title="RoomsInDelhi - Hotel Management API",
    description="Hotel, Room, Booking and Admin Management System",
    version="1.0.0",
    openapi_url="/api/v1/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    swagger_ui_parameters={
        "defaultModelsExpandDepth": -1
    },
)


# ==========================================================
# CORS CONFIGURATION
# ==========================================================

allowed_origins = [
    settings.FRONTEND_URL.rstrip("/"),
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",

   
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(set(allowed_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================================
# RATE LIMIT HANDLER
# ==========================================================

_rate_limit_exceeded_handle(app)


# ==========================================================
# STARTUP EVENT
# ==========================================================

@app.on_event("startup")
async def startup():

    print("===================================")
    print("Starting RoomsInDelhi API...")
    print("===================================")

    # DATABASE CONNECTION

    await check_db_connection()

    # CREATE DATABASE TABLES

    async with engine.begin() as conn:

        await conn.run_sync(
            Base.metadata.create_all
        )

        room_columns = await conn.run_sync(
            lambda sync_conn: {
                column["name"]
                for column in inspect(sync_conn).get_columns("rooms")
            }
        )
        if "total_rooms" not in room_columns:
            await conn.execute(
                text(
                    "ALTER TABLE rooms ADD COLUMN "
                    "total_rooms INTEGER NOT NULL DEFAULT 1"
                )
            )

        booking_columns = await conn.run_sync(
            lambda sync_conn: {
                column["name"]
                for column in inspect(sync_conn).get_columns("bookings")
            }
        )
        if "check_in_verification_status" not in booking_columns:
            await conn.execute(
                text(
                    "ALTER TABLE bookings ADD COLUMN "
                    "check_in_verification_status VARCHAR(30) "
                    "NOT NULL DEFAULT 'not_requested'"
                )
            )

        vendor_columns = await conn.run_sync(
            lambda sync_conn: {
                column["name"]
                for column in inspect(sync_conn).get_columns("vendors")
            }
        )
        if "rejection_reason" not in vendor_columns:
            await conn.execute(
                text("ALTER TABLE vendors ADD COLUMN rejection_reason TEXT")
            )

    print("Database connected successfully")

    print("All Hotel Management tables created")

    print(
        "Registered Tables:",
        list(Base.metadata.tables.keys())
    )

    print("===================================")
    print("RoomsInDelhi API Started")
    print("===================================")


# ==========================================================
# HEALTH CHECK API
# ==========================================================

@app.get("/")
async def root():

    return {
        "success": True,
        "message": "RoomsInDelhi Hotel Management API Running",
        "version": "1.0.0",
    }


@app.get("/health")
async def health():

    return {
        "success": True,
        "status": "healthy",
        "application": "RoomsInDelhi",
    }


# ==========================================================
# REGISTER ALL API ROUTES
# ==========================================================

app.include_router(
    main_router,
    prefix="/api/v1",
)
