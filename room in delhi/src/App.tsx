import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Stack,
  ThemeProvider,
  createTheme,
  Snackbar,
  Typography,
} from "@mui/material";
import { ArrowBack } from "@mui/icons-material";
import Topbar from "./components/Topbar/Topbar";
import Navbar from "./components/Navbar/Navbar";
import Hero from "./components/Hero/Hero";
import Offers from "./components/Offers/Offers";
import Fleet from "./components/Fleet/Fleet";
import HowItWorks from "./components/HowItWorks/HowItWorks";
import Benefits from "./components/Benefits/Benefits";
import Testimonials from "./components/Testimonials/Testimonials";
import Cities from "./components/Cities/Cities";
import CityDataDialog from "./components/CityDataDialog/CityDataDialog";
import Footer from "./components/Footer/Footer";
import BookingDialog from "./components/BookingDialog/BookingDialog";
import AvailabilityModal from "./components/AvailabilityModal/AvailabilityModal";
import PaymentModal from "./components/PaymentModal/PaymentModal";
import VendorPortal from "./components/Vendor/VendorPortal";
import AdminPanel from "./components/Admin/AdminPanel";
import type { AppViewMode } from "./components/ModeSwitcher/ModeSwitcher";
import AuthDialog from "./components/AuthDialog/AuthDialog";
import {
  authApi,
  hotelApi,
  bookingApi,
  cityApi,
  locationApi,
  adminApi,
} from "./api";
import type { Booking, City, Location, Room, PaymentTransaction, User, Vendor } from "./types";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#c9a227", contrastText: "#14212f" },
    secondary: { main: "#14212f" },
    success: { main: "#15803d" },
    text: { primary: "#14212f", secondary: "#6f7a88" },
    background: { default: "#fbfaf6", paper: "#ffffff" },
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", Inter, "Segoe UI", sans-serif',
    button: { textTransform: "none", fontWeight: 700 },
    h1: { fontWeight: 800 },
    h2: { fontWeight: 800 },
  },
  shape: { borderRadius: 12 },
});

const formatBookingDateTime = (value: string) => {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Date unavailable";
};

const formatBookingCurrency = (value: number) =>
  `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

interface MyBookingsPageProps {
  bookings: Booking[];
  currentUser: User | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onBack: () => void;
  onLogin: () => void;
}

function MyBookingsPage({
  bookings,
  currentUser,
  loading,
  error,
  onRefresh,
  onBack,
  onLogin,
}: MyBookingsPageProps) {
  return (
    <main>
      <Stack
        spacing={2}
        sx={{
          maxWidth: 1100,
          minHeight: "65vh",
          mx: "auto",
          px: { xs: 2, md: 4 },
          py: { xs: 3, md: 5 },
        }}
      >
        <Button
          startIcon={<ArrowBack />}
          onClick={onBack}
          sx={{ alignSelf: "flex-start" }}
        >
          Back to rooms
        </Button>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          My Bookings
        </Typography>
        <Typography color="text.secondary">
          View your guest, hotel, stay, and payment details.
        </Typography>

        {error && <Alert severity="error">{error}</Alert>}
        {!currentUser ? (
          <Alert
            severity="info"
            action={<Button color="inherit" onClick={onLogin}>Sign in</Button>}
          >
            Sign in to view your bookings.
          </Alert>
        ) : loading ? (
          <Stack sx={{ py: 4, alignItems: "center" }}>
            <CircularProgress size={28} />
          </Stack>
        ) : bookings.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            You do not have any bookings yet.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {bookings.map((booking) => (
              <Stack
                key={booking.id}
                spacing={1}
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                  p: { xs: 2, md: 3 },
                  bgcolor: "background.paper",
                }}
              >
                <Stack
                  sx={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                  }}
                >
                  <Typography sx={{ fontWeight: 700 }}>
                    {booking.hotelName || booking.roomName || booking.carName}
                  </Typography>
                  <Chip
                    size="small"
                    label={booking.status}
                    color={
                      booking.status.toLowerCase() === "pending"
                        ? "warning"
                        : booking.status.toLowerCase() === "cancelled"
                          ? "error"
                          : "success"
                    }
                  />
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  Booking: {booking.bookingNumber || booking.id}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Check-in: {formatBookingDateTime(booking.pickup)} · Check-out: {formatBookingDateTime(booking.dropoff)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Booked on: {formatBookingDateTime(booking.createdAt)}
                </Typography>
                <Stack
                  spacing={0.5}
                  sx={{ mt: 1, p: 1.5, borderRadius: 1.5, bgcolor: "grey.50" }}
                >
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Guest details
                  </Typography>
                  <Typography variant="body2">
                    {booking.guestName}
                    {booking.guestPhone ? ` · ${booking.guestPhone}` : ""}
                  </Typography>
                  {booking.guestEmail && (
                    <Typography variant="body2" color="text.secondary">
                      {booking.guestEmail}
                    </Typography>
                  )}
                </Stack>
                {(booking.hotelAddress || booking.city || booking.hotelContactNumber || booking.hotelEmail) && (
                  <Stack spacing={0.5}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      Hotel details
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {[booking.hotelAddress, booking.city].filter(Boolean).join(", ")}
                    </Typography>
                    {booking.hotelContactNumber && (
                      <Typography variant="body2" color="text.secondary">
                        Hotel phone: {booking.hotelContactNumber}
                      </Typography>
                    )}
                    {booking.hotelEmail && (
                      <Typography variant="body2" color="text.secondary">
                        Hotel email: {booking.hotelEmail}
                      </Typography>
                    )}
                  </Stack>
                )}
                {(booking.roomNumber || booking.roomType || booking.bedType || booking.roomCapacity || booking.roomDescription) && (
                  <Stack spacing={0.5}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      Room details
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {[booking.roomType, booking.bedType, booking.roomNumber && `Room ${booking.roomNumber}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </Typography>
                    {booking.roomCapacity && (
                      <Typography variant="body2" color="text.secondary">
                        Capacity: {booking.roomCapacity} guests
                      </Typography>
                    )}
                    {booking.roomPricePerNight !== undefined && (
                      <Typography variant="body2" color="text.secondary">
                        Price per night: {formatBookingCurrency(booking.roomPricePerNight)}
                      </Typography>
                    )}
                    {booking.roomDescription && (
                      <Typography variant="body2" color="text.secondary">
                        {booking.roomDescription}
                      </Typography>
                    )}
                  </Stack>
                )}
                <Stack spacing={0.5}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Stay and price breakdown
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {booking.nights ?? 0} nights · {booking.adults ?? 1} adults · {booking.children ?? 0} children
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Base amount: {formatBookingCurrency(booking.baseFare)}
                    {booking.taxesFee ? ` · Tax: ${formatBookingCurrency(booking.taxesFee)}` : ""}
                    {booking.discount ? ` · Discount: ${formatBookingCurrency(booking.discount)}` : ""}
                  </Typography>
                </Stack>
                {booking.specialRequests && (
                  <Typography variant="body2" color="text.secondary">
                    Special requests: {booking.specialRequests}
                  </Typography>
                )}
                {booking.cancellationReason && (
                  <Typography variant="body2" color="error">
                    Cancellation reason: {booking.cancellationReason}
                  </Typography>
                )}
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Total: {formatBookingCurrency(booking.total)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        )}

        <Button
          variant="outlined"
          onClick={onRefresh}
          disabled={loading || !currentUser}
          sx={{ alignSelf: "flex-start" }}
        >
          Refresh bookings
        </Button>
      </Stack>
    </main>
  );
}

export default function App() {
  const isAdminRoute = () =>
    window.location.pathname.replace(/\/+$/, "") === "/admin";
  const adminRoute = isAdminRoute();

  // Current app mode: customer | vendor | admin
  const [mode, setMode] = useState<AppViewMode>(() =>
    adminRoute ? "admin" : "customer",
  );

  // Core Dynamic Store States (Loaded from the FastAPI Backend)
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsPageOpen, setBookingsPageOpen] = useState(
    () => window.location.pathname.replace(/\/+$/, "") === "/my-bookings",
  );
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [vendors] = useState<Vendor[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);

  // Search itinerary state for Delhi
  const [city, setCity] = useState("Connaught Place");
  const [availableCities, setAvailableCities] = useState<City[]>([]);
  const [availableLocations, setAvailableLocations] = useState<Array<{ id?: string | number; name: string; city_id: string | number }>>([]);
  const [cityDataOpen, setCityDataOpen] = useState(false);
  const [pickup, setPickup] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    date.setHours(12, 0, 0, 0);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [dropoff, setDropoff] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 2);
    date.setHours(11, 0, 0, 0);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [delivery, setDelivery] = useState(true);
  const [notice, setNotice] = useState("");

  // Modals state
  const [availabilityCar, setAvailabilityCar] = useState<Room | null>(null);
  const [bookingCar, setBookingCar] = useState<Room | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [pendingBookingData, setPendingBookingData] = useState<{
    city: string;
    pickup: string;
    dropoff: string;
    durationHours: number;
    delivery: boolean;
    deliveryAddress?: string;
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    licenseNumber?: string;
    rateHr: number;
    baseFare: number;
    convenienceFee: number;
    protectionFee: number;
    protectionPlan: "basic" | "zero_liability";
    couponCode?: string;
    discount: number;
    total: number;
  } | null>(null);

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem("rid_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const isAdminUser = String(currentUser?.role || "").toLowerCase() === "admin";
  const hasSavedToken = (() => {
    try {
      return Boolean(
        localStorage.getItem("ACCESS_TOKEN") ||
        localStorage.getItem("token") ||
        localStorage.getItem("rid_token"),
      );
    } catch {
      return false;
    }
  })();
  const [authOpen, setAuthOpen] = useState(
    adminRoute && !(isAdminUser && hasSavedToken),
  );
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authRole, setAuthRole] = useState<"customer" | "vendor" | "admin">(
    adminRoute ? "admin" : "customer",
  );

  const notify = useCallback((msg: string) => setNotice(msg), []);

  const refreshUserBookings = useCallback(async () => {
    if (!currentUser || isAdminUser) {
      setBookings([]);
      return;
    }

    setBookingsLoading(true);
    setBookingsError("");
    try {
      setBookings(await bookingApi.getBookings());
    } catch (error) {
      setBookingsError(
        error instanceof Error ? error.message : "Could not load your bookings.",
      );
    } finally {
      setBookingsLoading(false);
    }
  }, [currentUser, isAdminUser]);

  useEffect(() => {
    void refreshUserBookings();
  }, [refreshUserBookings]);

  const handleOpenBookings = useCallback(() => {
    if (window.location.pathname.replace(/\/+$/, "") !== "/my-bookings") {
      window.history.pushState({}, "", "/my-bookings");
    }
    setBookingsPageOpen(true);
    void refreshUserBookings();
  }, [refreshUserBookings]);

  const handleCloseBookings = useCallback(() => {
    setBookingsPageOpen(false);
    if (window.location.pathname.replace(/\/+$/, "") === "/my-bookings") {
      window.history.replaceState({}, "", "/");
    }
  }, []);

  useEffect(() => {
    const syncBookingsRoute = () => {
      setBookingsPageOpen(
        window.location.pathname.replace(/\/+$/, "") === "/my-bookings",
      );
    };
    window.addEventListener("popstate", syncBookingsRoute);
    return () => window.removeEventListener("popstate", syncBookingsRoute);
  }, []);

  const handleOpenCityData = useCallback(() => {
    const token =
      localStorage.getItem("ACCESS_TOKEN") ||
      localStorage.getItem("token") ||
      localStorage.getItem("rid_token");
    if (!currentUser || !token) {
      setAuthMode("login");
      setAuthRole("customer");
      setAuthOpen(true);
      notify("Sign in with a customer account to add city data.");
      return;
    }
    if (currentUser.role !== "customer") {
      notify("Only customer accounts can add city data.");
      return;
    }
    setCityDataOpen(true);
  }, [currentUser, notify]);

  const enterMode = useCallback((nextMode: AppViewMode) => {
    if (nextMode === "customer") {
      setMode("customer");
      return;
    }

    const accessToken =
      localStorage.getItem("ACCESS_TOKEN") ||
      localStorage.getItem("token") ||
      localStorage.getItem("rid_token");
    if (nextMode === "vendor" && currentUser && accessToken) {
      setMode("vendor");
      return;
    }

    const userRole = currentUser?.role;
    const hasRole = nextMode === "admin"
      ? userRole === "admin"
      : userRole === "vendor" || userRole === "hotel_owner";

    if (hasRole) {
      setMode(nextMode);
      return;
    }

    setAuthMode("login");
    setAuthRole(nextMode);
    setAuthOpen(true);
  }, [currentUser]);

  // 1. Initial Data Fetch from FastAPI Backend on Mount
  useEffect(() => {
    let isMounted = true;

    // Fetch live Rooms from FastAPI /cars or /rooms
    hotelApi
      .getRooms()
      .then((roomsList: Room[]) => {
        if (isMounted && roomsList && roomsList.length > 0) {
          setRooms(roomsList);
        }
      })
      .catch((err: Error) => {
        console.warn("FastAPI /rooms:", err.message);
      });

    // If ACCESS_TOKEN exists, verify user with /auth/me
    const token = localStorage.getItem("ACCESS_TOKEN") || localStorage.getItem("token");
    if (token) {
      authApi
        .getProfile()
        .then((user) => {
          if (isMounted && user) {
            setCurrentUser(user);
            localStorage.setItem("rid_user", JSON.stringify(user));
            if (isAdminRoute()) {
              const isAdmin = String(user.role || "").toLowerCase() === "admin";
              setMode("admin");
              setAuthRole("admin");
              setAuthOpen(!isAdmin);
            }
          }
        })
        .catch(() => {
          if (isMounted && isAdminRoute()) {
            setCurrentUser(null);
            setAuthRole("admin");
            setAuthOpen(true);
          }
        });

    }

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    cityApi.getCities().then(async (items) => {
      if (!active) return;
      setAvailableCities(items);
      const locationGroups = await Promise.all(items
        .filter((item) => item.id !== undefined)
        .map((item) => locationApi.getLocationsByCity(item.id as string | number).catch(() => [])));
      if (active) setAvailableLocations(locationGroups.flat());
    }).catch((error: Error) => console.warn("Could not load cities:", error.message));
    return () => { active = false; };
  }, []);

  const navigate = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const handleCustomerNavigate = useCallback((id: string) => {
    if (bookingsPageOpen) {
      handleCloseBookings();
      if (id !== "home") {
        window.requestAnimationFrame(() => navigate(id));
      }
      return;
    }
    navigate(id);
  }, [bookingsPageOpen, handleCloseBookings, navigate]);

  // Search button handler
  const handleSearch = useCallback(() => {
    const start = new Date(pickup).getTime();
    const end = new Date(dropoff).getTime();
    if (!start || !end || end <= start) {
      notify("Check-out time must be after check-in time");
      return;
    }
    navigate("cars");
    notify(`Showing verified rooms available in ${city}`);
  }, [pickup, dropoff, city, navigate, notify]);

  // City tile pick handler
  const handleCityPick = useCallback(
    (name: string) => {
      setCity(name);
      navigate("home");
      notify(`Locality set to ${name}`);
    },
    [navigate, notify],
  );

  const handleCityAdded = useCallback((createdCity: City) => {
    setAvailableCities((current) => [
      createdCity,
      ...current.filter((item) => item.id !== createdCity.id),
    ]);
    setCity(createdCity.name);
    notify(`City ${createdCity.name} added and available now.`);
  }, [notify]);

  const handleLocationAdded = useCallback((createdLocation: Location) => {
    setAvailableLocations((current) => [
      createdLocation,
      ...current.filter((item) => item.id !== createdLocation.id),
    ]);
    setCity(createdLocation.name);
    notify(`Locality ${createdLocation.name} added and available now.`);
  }, [notify]);

  // Click on "Check Availability" opens AvailabilityModal
  const handleCheckAvailability = useCallback((room: Room) => {
    setAvailabilityCar(room);
  }, []);

  // When user finishes checking availability and clicks "Book This Room"
  const handleProceedFromAvailability = useCallback(
    (room: Room, details: { pickup: string; dropoff: string; delivery: boolean }) => {
      setPickup(details.pickup);
      setDropoff(details.dropoff);
      setDelivery(details.delivery);
      setAvailabilityCar(null);
      setBookingCar(room);
      notify(`${room.name} verified & available! Fill guest details to confirm.`);
    },
    [notify],
  );

  // Click on "Book now" opens BookingDialog
  const handleOpenBooking = useCallback((room: Room) => {
    setBookingCar(room);
  }, []);

  // From BookingDialog -> Proceed to PaymentModal
  const handleProceedToPayment = useCallback(
    (
      room: Room,
      bookingDetails: {
        city: string;
        pickup: string;
        dropoff: string;
        durationHours: number;
        delivery: boolean;
        deliveryAddress?: string;
        guestName: string;
        guestPhone: string;
        guestEmail?: string;
        licenseNumber?: string;
        rateHr: number;
        baseFare: number;
        convenienceFee: number;
        protectionFee: number;
        protectionPlan: "basic" | "zero_liability";
        couponCode?: string;
        discount: number;
        total: number;
      }
    ) => {
      const accessToken =
        localStorage.getItem("ACCESS_TOKEN") ||
        localStorage.getItem("token") ||
        localStorage.getItem("rid_token");
      const roomId = Number(room.room_id || room.id);
      const hotelId = Number(room.hotel_id);
      if (!currentUser || !accessToken) {
        setAuthMode("login");
        setAuthRole("customer");
        setAuthOpen(true);
        notify("Sign in before creating a booking.");
        return;
      }
      if (
        !Number.isSafeInteger(roomId) ||
        roomId <= 0 ||
        !Number.isSafeInteger(hotelId) ||
        hotelId <= 0
      ) {
        notify("Choose a valid live room listing.");
        return;
      }
      setBookingCar(room);
      setPendingBookingData(bookingDetails);
      setPaymentOpen(true);
    },
    [currentUser, notify]
  );

  // When payment succeeds in Razorpay PaymentModal
  const handlePaymentSuccess = useCallback(
    async (newBooking: Booking) => {
      if (!bookingCar) {
        throw new Error("The selected room is no longer available.");
      }
      const roomId = Number(bookingCar.room_id || bookingCar.id);
      const hotelId = Number(bookingCar.hotel_id);
      const createdBooking = await bookingApi.createBooking({
        hotel_id: hotelId,
        room_id: roomId,
        check_in: newBooking.pickup.slice(0, 10),
        check_out: newBooking.dropoff.slice(0, 10),
        adults: 1,
        children: 0,
        total_rooms: 1,
        base_amount: newBooking.baseFare,
        discount_amount: Math.min(newBooking.discount, newBooking.baseFare),
        tax_amount: 0,
        total_amount: newBooking.total,
      });
      const savedBooking: Booking = {
        ...newBooking,
        ...createdBooking,
        bookingNumber: createdBooking.bookingNumber,
        carName: newBooking.carName,
        carImage: newBooking.carImage,
        roomName: newBooking.roomName,
        hotelName: newBooking.hotelName,
        city: newBooking.city,
        guestName: newBooking.guestName,
        guestPhone: newBooking.guestPhone,
        guestEmail: newBooking.guestEmail,
        paymentId: newBooking.paymentId,
        paymentMethod: newBooking.paymentMethod,
      };
      setBookings((prev) => [savedBooking, ...prev]);
      window.dispatchEvent(new Event("notifications:refresh"));

      // Payment transactions remain local until gateway integration is configured.
      const newTx: PaymentTransaction = {
        id: `tx-${Date.now()}`,
        bookingId: savedBooking.id,
        guestName: savedBooking.guestName,
        hotelName: savedBooking.hotelName || "Hotel In Delhi",
        roomName: savedBooking.roomName || savedBooking.carName,
        carName: savedBooking.carName,
        amount: savedBooking.total,
        method: (savedBooking.paymentMethod as PaymentTransaction["method"]) || "UPI",
        status: "Pending",
        date: new Date().toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        reference: savedBooking.paymentId,
        commission: Math.round(savedBooking.total * 0.12),
        vendorPayout: Math.round(savedBooking.total * 0.88),
      };

      setPayments((prev) => [newTx, ...prev]);
      notify(`Booking request saved. Reference: ${savedBooking.bookingNumber || savedBooking.id}`);
      return savedBooking;
    },
    [bookingCar, notify]
  );

  // Vendor actions: sync to backend
  const handleAddCar = useCallback(
    (newRoom: Room) => {
      const roomPayload = {
        hotel_id: Number(newRoom.hotel_id) || undefined,
        room_name: newRoom.name,
        room_number: newRoom.roomNumber || newRoom.name,
        bed_type: newRoom.bedType,
        room_type: newRoom.category,
        capacity: newRoom.occupancy,
        total_rooms: newRoom.total_rooms,
        price_per_night: newRoom.priceNight,
        amenities: newRoom.amenities
          ? Object.fromEntries(newRoom.amenities.map((amenity) => [amenity, true]))
          : undefined,
        images: newRoom.images?.length
          ? newRoom.images.map((image) => image.image_url)
          : [newRoom.image],
      };
      hotelApi
        .createRoom(roomPayload)
        .then((created: Room) => {
          setRooms((prev) => [created || newRoom, ...prev]);
          notify(`${newRoom.name} listed successfully on RoomsInDelhi!`);
        })
        .catch((err: Error) => {
            notify(`Room was not saved: ${err.message}`);
        });
    },
    [notify]
  );

  const handleToggleCarStatus = useCallback(
    (roomId: string) => {
      const targetRoom = rooms.find((r) => r.id === roomId);
      const newStatus = targetRoom?.status === "Maintenance" || targetRoom?.status === "Cleaning" ? "Available" : "Cleaning";

      hotelApi
        .updateRoomStatus(roomId, newStatus)
        .then(() => setRooms((prev) =>
          prev.map((r) => (r.id === roomId ? { ...r, status: newStatus } : r))
        ))
        .catch((err: Error) => notify(`Room status was not updated: ${err.message}`));
    },
    [rooms]
  );

  // Admin actions: sync to backend
  const handleDeleteCar = useCallback(
    (roomId: string) => {
      adminApi
        .deleteAdminRoom(roomId)
        .then(() => {
          setRooms((prev) => prev.filter((r) => r.id !== roomId));
          notify("Room removed from active inventory.");
        })
        .catch((err: Error) => {
          notify(`Room was not deleted: ${err.message}`);
        });
    },
    [notify]
  );

  const handleUpdateBookingStatus = useCallback(
    (bookingId: string, status: Booking["status"]) => {
      bookingApi
        .updateBookingStatus(bookingId, status)
        .then(() => setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
        ))
        .catch((err: Error) => notify(`Booking status was not updated: ${err.message}`));
    },
    [notify]
  );

  const handleRefundPayment = useCallback(
    (paymentId: string) => {
      setPayments((prev) =>
        prev.map((p) => (p.id === paymentId ? { ...p, status: "Refunded" } : p))
      );
      notify(`Initiated refund for transaction ${paymentId}`);
    },
    [notify]
  );

  const handleAuthSuccess = useCallback(
    (user: User, authType: "login" | "signup", role: "customer" | "vendor" | "admin") => {
      const normalizedUser = { ...user, role: role === "vendor" ? "hotel_owner" : role };
      setCurrentUser(normalizedUser);
      try {
        localStorage.setItem("rid_user", JSON.stringify(normalizedUser));
      } catch {
        // ignore
      }
      setAuthOpen(false);
      setMode(role === "admin" ? "admin" : "customer");
      notify(
        authType === "signup"
          ? `Account created! Welcome to RoomsInDelhi, ${normalizedUser.name}.`
          : `Welcome back, ${normalizedUser.name}!`
      );
    },
    [notify]
  );

  const handleVendorOnboarded = useCallback(() => {
    setCurrentUser((user) => {
      if (!user) return user;

      const updatedUser = { ...user, role: "hotel_owner" };
      try {
        localStorage.setItem("rid_user", JSON.stringify(updatedUser));
      } catch {
        // ignore
      }
      return updatedUser;
    });
  }, []);

  const handleLogout = useCallback(() => {
    setCurrentUser(null);
    try {
      localStorage.removeItem("ACCESS_TOKEN");
      localStorage.removeItem("token");
      localStorage.removeItem("REFRESH_TOKEN");
      localStorage.removeItem("rid_user");
    } catch {
      // ignore
    }
    notify("You have been signed out.");
  }, [notify]);

  const handleAuthClose = useCallback(() => {
    if (isAdminRoute() && !isAdminUser) return;
    setAuthOpen(false);
  }, [isAdminUser]);

  const currentVendor: Vendor = {
    id: String(currentUser?.id || ""),
    name: currentUser?.name || "Hotelier",
    phone: currentUser?.mobile || "",
    email: currentUser?.email || "",
    city: "Delhi",
    hotelName: "",
    totalEarnings: 0,
    pendingPayout: 0,
    rating: 0,
  };

  return (
    <ThemeProvider theme={theme}>
      {/* VIEW: ADMIN PANEL */}
      {mode === "admin" && isAdminUser && (
        <AdminPanel
          adminEmail={currentUser?.email || ""}
          cars={rooms}
          bookings={bookings}
          vendors={vendors}
          payments={payments}
          onAddCar={handleAddCar}
          onDeleteCar={handleDeleteCar}
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onRefundPayment={handleRefundPayment}
          onBackToCustomer={() => {
            setMode("customer");
            if (isAdminRoute()) window.history.replaceState({}, "", "/");
          }}
          onOpenVendor={() => setMode("vendor")}
          notify={notify}
        />
      )}

      {/* VIEW: VENDOR / HOTELIER PORTAL */}
      {mode === "vendor" && (
        <VendorPortal
          vendor={currentVendor}
          onAddCar={handleAddCar}
          onToggleCarStatus={handleToggleCarStatus}
          onBackToCustomer={() => setMode("customer")}
          onVendorOnboarded={handleVendorOnboarded}
          notify={notify}
        />
      )}

      {/* VIEW: CUSTOMER STOREFRONT */}
      {mode === "customer" && (
        <>
          <Topbar notify={notify} />
          <Navbar
            city={city}
            setCity={setCity}
            availableLocations={availableLocations}
            currentUser={currentUser}
            onLogin={() => {
              setAuthMode("login");
              setAuthRole("customer");
              setAuthOpen(true);
            }}
            onLogout={handleLogout}
            onNavigate={handleCustomerNavigate}
            onOpenVendor={() => enterMode("vendor")}
            onOpenBookings={handleOpenBookings}
          />

          {bookingsPageOpen ? (
            <MyBookingsPage
              bookings={bookings}
              currentUser={currentUser}
              loading={bookingsLoading}
              error={bookingsError}
              onRefresh={() => void refreshUserBookings()}
              onBack={handleCloseBookings}
              onLogin={() => {
                setAuthMode("login");
                setAuthRole("customer");
                setAuthOpen(true);
              }}
            />
          ) : (
            <main>
              <Hero
                city={city}
                setCity={setCity}
                availableLocations={availableLocations}
                pickup={pickup}
                setPickup={setPickup}
                dropoff={dropoff}
                setDropoff={setDropoff}
                delivery={delivery}
                setDelivery={setDelivery}
                onSearch={handleSearch}
              />
              <Fleet
                city={city}
                cars={rooms}
                onCheckAvailability={handleCheckAvailability}
                onBook={handleOpenBooking}
                notify={notify}
              />
              <Offers notify={notify} />
              <HowItWorks />
              <Benefits />
              <Testimonials />
              <Cities value={city} onPick={handleCityPick} onAddData={handleOpenCityData} cities={availableLocations.map((location) => ({
                id: location.id,
                name: location.name,
                hotels: "Verified hotels",
              }))} />
            </main>
          )}

          <Footer onNavigate={handleCustomerNavigate} notify={notify} />
        </>
      )}

      {/* CHECK ROOM AVAILABILITY MODAL (4-SIDES ROTATOR) */}
      <AvailabilityModal
        car={availabilityCar}
        city={city}
        initialPickup={pickup}
        initialDropoff={dropoff}
        initialDelivery={delivery}
        onClose={() => setAvailabilityCar(null)}
        onProceedToBook={handleProceedFromAvailability}
      />

      {/* HOTEL ROOM BOOKING MODAL */}
      <BookingDialog
        car={bookingCar}
        city={city}
        pickup={pickup}
        dropoff={dropoff}
        delivery={delivery}
        currentUser={currentUser}
        onClose={() => setBookingCar(null)}
        onProceedToPayment={handleProceedToPayment}
      />

      {/* RAZORPAY HOTEL PAYMENT SYSTEM MODAL */}
      <PaymentModal
        open={paymentOpen}
        car={bookingCar}
        bookingData={pendingBookingData}
        onClose={() => {
          setPaymentOpen(false);
          setBookingCar(null);
          setPendingBookingData(null);
        }}
        onPaymentSuccess={handlePaymentSuccess}
      />

      {/* AUTH LOGIN / SIGNUP MODAL */}
      <AuthDialog
        open={authOpen}
        initialMode={adminRoute ? "login" : authMode}
        initialRole={authRole}
        onClose={handleAuthClose}
        onSuccess={handleAuthSuccess}
      />

      <CityDataDialog
        open={cityDataOpen}
        cities={availableCities}
        onClose={() => setCityDataOpen(false)}
        onCityAdded={handleCityAdded}
        onLocationAdded={handleLocationAdded}
      />

      {/* GLOBAL TOAST NOTIFICATION */}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3600}
        onClose={() => setNotice("")}
        message={notice}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      />
    </ThemeProvider>
  );
}
