# 🏨 RoomsInDelhi.com — Hotel Management FastAPI + MySQL Backend Guide

Welcome to the **RoomsInDelhi.com** Hotel Management & Room Booking Platform backend integration guide.

---

## 📁 Project API Structure (`src/api/`)

```
src/api/
├── axios.ts           # Central Axios Client with automatic Bearer Token & error handling
├── authApi.ts         # Authentication (POST /auth/register, POST /auth/login, POST /auth/refresh, GET /auth/me)
├── cityApi.ts         # Delhi Localities (GET/POST /location/cities)
├── locationApi.ts     # Hub / Landmark locations in Delhi (GET/POST /location/cities/{city_id}/locations)
├── roomApi.ts         # Room listings, 360° views, availability, CRUD, FormData photo uploads
├── carApi.ts          # Backward-compatible bridge to roomApi
├── bookingApi.ts      # Hotel reservations, check-in, check-out, status, cancellation
├── vendorApi.ts       # Hotelier / Partner onboard, profile, listed rooms, occupancy & revenue
├── adminApi.ts        # Hotel operations admin, user list, partner KYC approval/rejection, booking logs
└── index.ts           # Unified export
```

---

## ⚙️ 1. Connecting Your FastAPI + MySQL Backend

Aapka backend `http://localhost:9000` par run hota hai:
`.env` file config:
```env
VITE_API_URL=http://localhost:9000/api/v1
PORT=9000
```

---

## 🔌 2. Complete FastAPI Endpoints & JSON Payloads

### 🏙️ City and Locality Data

- `GET /city/cities` and `GET /city/cities/{city_id}/locations` are public.
- Authenticated customer accounts can create cities with `POST /city/cities` and locations with `POST /city/cities/{city_id}/locations`. New records are active immediately; duplicate names are rejected.
- Admin accounts can also create these records. Vendor and unauthenticated write requests are rejected.

### 🔑 A. Authentication (`authApi.ts`)

#### 1. Guest / Hotelier Signup
- **Route**: `POST /auth/register`
- **Request Body**:
```json
{
  "name": "Rohit Verma",
  "email": "user@example.com",
  "mobile": "+91 98450 12891",
  "password": "password123"
}
```
- **Response**:
```json
{
  "access_token": "eyJhbGciOi...",
  "refresh_token": "eyJhbGciOi...",
  "token_type": "bearer",
  "user": {
    "name": "Rohit Verma",
    "email": "user@example.com",
    "mobile": "+91 98450 12891"
  }
}
```

#### 2. Login
- **Route**: `POST /auth/login`
- **Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

---

### 🛏️ B. Hotel Rooms & Stays (`roomApi.ts`)

#### 1. Fetch Rooms List
- **Route**: `GET /rooms?locality=Connaught+Place&category=Executive+Suite`
- **Response**:
```json
[
  {
    "id": "room-1",
    "name": "Luxury King Suite",
    "hotelName": "Hotel Grand Heritage CP",
    "category": "Executive Suite",
    "bedType": "King Bed",
    "occupancy": 2,
    "areaSqFt": 380,
    "priceNight": 2499,
    "rating": 4.9,
    "reviewsCount": 342,
    "image": "https://images.pexels.com/...",
    "sides": {
      "bed": "https://...",
      "bathroom": "https://...",
      "view": "https://...",
      "interior": "https://"
    },
    "locality": "Connaught Place",
    "city": "New Delhi",
    "status": "Available",
    "isCoupleFriendly": true,
    "acceptsLocalId": true
  }
]
```

#### 2. Check Room Availability (`phela room check kara fir book kara`)
- **Route**: `GET /rooms/{id}/availability?checkIn=...&checkOut=...`
- **Response**:
```json
{
  "available": true,
  "nights": 2,
  "estimatedFare": 4998,
  "message": "Room is sanitized, inspected and ready for check-in."
}
```

---

### 💳 C. Bookings & Razorpay Payment (`bookingApi.ts`)

#### 1. Create Confirmed Hotel Booking
- **Route**: `POST /bookings`
- **Request Body**:
```json
{
  "roomId": "room-1",
  "hotelName": "Hotel Grand Heritage CP",
  "roomName": "Luxury King Suite",
  "locality": "Connaught Place",
  "city": "New Delhi",
  "checkIn": "2026-05-10T12:00",
  "checkOut": "2026-05-12T11:00",
  "nights": 2,
  "guests": 2,
  "guestName": "Rohit Verma",
  "guestPhone": "+91 98450 12891",
  "guestEmail": "user@example.com",
  "idProofNumber": "4891 0231 9912 (Aadhaar)",
  "mealPlan": "breakfast",
  "baseFare": 4998,
  "taxesFee": 599,
  "discount": 300,
  "total": 5297,
  "paymentId": "pay_xyz123",
  "paymentMethod": "Razorpay UPI"
}
```

---

### 🏨 D. Hoteliers & Admin Panel (`vendorApi.ts`, `adminApi.ts`)
- `POST /vendors/onboard`: Register a new hotel partner
- `GET /vendors/revenue`: Payout balance and occupancy stats
- `POST /hotel/with-images` and `POST /admin/hotels/with-images`: Create a hotel with 4–8 photos; photos are stored under `hotels/{hotel-name}-{hotel-id}/property`
- `POST /hotel/upload-image?hotel_id={id}` and `POST /admin/upload-image?hotel_id={id}`: Upload room photos under that hotel's `rooms` folder
- KYC front/back images are stored separately under `vendor-kyc/{business-name}-{vendor-id}` as authenticated Cloudinary assets; API responses provide signed URLs
- `GET /admin/users`: Registered guest directory with KYC status
- `GET /admin/kyc/pending`: Pending hotelier KYC documents
- `PATCH /admin/kyc/{id}/approve`: Approve hotel partner
- `PATCH /admin/kyc/{id}/reject`: Reject hotel partner
- `GET /admin/booking`: All system bookings with Check-In & Check-Out controls
