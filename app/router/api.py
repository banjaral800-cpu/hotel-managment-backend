from fastapi import APIRouter

from app.module.auth.authcontroller import auth
from app.module.hotel.hotelcontroller import router as hotel_router
from app.module.admin.admincontroller import router as admin_router
from app.module.vendor.vendorcontroller import router as vendor_router
from app.module.booking.bookingcontroller import router as booking_router
from app.module.city.citycontroller import router as city_router
from app.module.coupon.couponcontroller import router as coupon_router
from app.module.payment.paymentcontroller import router as payment_router


router= APIRouter()


# AUTH ROUTES


router.include_router(
    auth,
    prefix="/auth",
    tags=["Auth"],
)



# HOTEL ROUTES

router.include_router(
    hotel_router,
    prefix="/hotel",
    tags=["Hotel"]

)


# VENDOR ROUTES

router.include_router(
    vendor_router,
    prefix="/vendors",
    tags=["Vendor"]

)

router.include_router(
    vendor_router,
    prefix="/vendor",
    tags=["Vendor"],
    include_in_schema=False,
)




# ADMIN ROUTES

router.include_router(
    admin_router,
    prefix="/admin",
    tags=["Admin"]

)

# BOOKING ROUTES

router.include_router(
    booking_router,
    prefix="/booking",
    tags=["Booking"]

)

router.include_router(
    city_router,
    prefix="/city",
    tags=["City"]

)

router.include_router(
    coupon_router,
    prefix="/coupon",
    tags=["Coupon"]

)


router.include_router(
    payment_router,
    prefix="/payment",
    tags=["Payment"]

)

