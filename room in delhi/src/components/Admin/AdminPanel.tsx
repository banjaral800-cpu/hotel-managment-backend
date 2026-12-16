import { useState, useId, useEffect, useCallback } from "react";
import {
  Button,
  TextField,
  Chip,
  IconButton,
  Dialog,
  DialogContent,
  DialogActions,
  DialogTitle,
  MenuItem,
  InputAdornment,
} from "@mui/material";
import {
  BarChart,
  Hotel,
  CalendarMonth,
  People,
  AccountBalanceWallet,
  Star,
  Article,
  Search,
  Add,
  DeleteOutlined,
  Check,
  Close,
  Storefront,
  ArrowBack,
  AddPhotoAlternate,
} from "@mui/icons-material";
import { adminApi } from "../../api/adminApi";
import { cityApi } from "../../api/cityApi";
import { locationApi } from "../../api/locationApi";
import type { Booking, Room, PaymentTransaction, Vendor, AdminKYCItem, AdminVendor, AdminVendorDetails, City, Location } from "../../types";
import PropertyCreatePreview from "../PropertyCreatePreview";
import "./AdminPanel.scss";

type RejectionTarget = {
  kind: "vendor" | "kyc";
  id: string | number;
  name: string;
};

type VendorRevenueOverview = {
  total_revenue: string;
  total_paid_bookings: number;
  monthly_revenue: string;
  monthly_paid_bookings: number;
};

interface AdminPanelProps {
  adminEmail: string;
  cars: Room[];
  bookings: Booking[];
  vendors: Vendor[];
  payments: PaymentTransaction[];
  onAddCar: (room: Room) => void;
  onDeleteCar: (roomId: string) => void;
  onUpdateBookingStatus: (bookingId: string, status: Booking["status"]) => void;
  onRefundPayment: (paymentId: string) => void;
  onBackToCustomer: () => void;
  onOpenVendor: () => void;
  notify: (msg: string) => void;
}

export const ADMIN_SIDEBAR_LINKS = [
  { id: "analytics", label: "Analytics", icon: BarChart },
  { id: "cars", label: "Rooms & Hotels", icon: Hotel },
  { id: "bookings", label: "Guest Bookings", icon: CalendarMonth },
  { id: "vendors", label: "Hoteliers / Hosts", icon: Storefront },
  { id: "payments", label: "Payments Ledger", icon: AccountBalanceWallet },
  { id: "users", label: "Guests Directory", icon: People },
  { id: "reviews", label: "Reviews & Ratings", icon: Star },
  { id: "blogs", label: "Delhi Guides", icon: Article },
];

export default function AdminPanel({
  adminEmail,
  cars: rooms,
  bookings,
  payments,
  onDeleteCar: onDeleteRoom,
  onUpdateBookingStatus,
  onRefundPayment,
  onBackToCustomer,
  onOpenVendor,
  notify,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState("analytics");
  const [searchQuery, setSearchQuery] = useState("");
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [addHotelOpen, setAddHotelOpen] = useState(false);
  const [adminHotels, setAdminHotels] = useState<Array<{
    id: string | number;
    name: string;
    vendor_name?: string;
    address?: string;
    status?: string;
    images?: string[];
    room_count?: number;
  }>>([]);
  const [hotelApprovalId, setHotelApprovalId] = useState<string | number | null>(null);
  const [adminBookingRows, setAdminBookingRows] = useState<Booking[] | null>(null);
  const [checkInReviewBookingId, setCheckInReviewBookingId] = useState<string | null>(null);
  const [adminCities, setAdminCities] = useState<City[]>([]);
  const [adminLocations, setAdminLocations] = useState<Location[]>([]);
  const [adminVendorRows, setAdminVendorRows] = useState<AdminVendor[]>([]);
  const [selectedRevenueVendor, setSelectedRevenueVendor] = useState<AdminVendor | null>(null);
  const [vendorDetails, setVendorDetails] = useState<AdminVendorDetails | null>(null);
  const [vendorDetailsLoading, setVendorDetailsLoading] = useState(false);
  const [vendorDetailsError, setVendorDetailsError] = useState("");
  const [revenueMonth, setRevenueMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [vendorRevenue, setVendorRevenue] = useState<VendorRevenueOverview | null>(null);
  const [vendorRevenueLoading, setVendorRevenueLoading] = useState(false);
  const [vendorRevenueError, setVendorRevenueError] = useState("");
  const [hotelImageFiles, setHotelImageFiles] = useState<File[]>([]);
  const [newRoomImageFiles, setNewRoomImageFiles] = useState<File[]>([]);
  const [newHotelName, setNewHotelName] = useState("");
  const [newHotelAddress, setNewHotelAddress] = useState("");
  const [newHotelDescription, setNewHotelDescription] = useState("");
  const [newHotelContactMobile, setNewHotelContactMobile] = useState("");
  const [newHotelContactEmail, setNewHotelContactEmail] = useState("");
  const [newHotelVendorId, setNewHotelVendorId] = useState("");
  const [newHotelCityId, setNewHotelCityId] = useState("");
  const [newHotelLocationId, setNewHotelLocationId] = useState("");
  const [hotelFormError, setHotelFormError] = useState("");
  const [hotelSubmitting, setHotelSubmitting] = useState(false);

  const [kycPending, setKycPending] = useState<AdminKYCItem[]>([]);
  const [vendorRows, setVendorRows] = useState<AdminVendor[]>([]);
  const [createdRooms, setCreatedRooms] = useState<Room[]>([]);
  const [selectedKycPreview, setSelectedKycPreview] = useState<AdminKYCItem | null>(null);
  const [kycProcessingId, setKycProcessingId] = useState<string | number | null>(null);
  const [rejectionTarget, setRejectionTarget] = useState<RejectionTarget | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionError, setRejectionError] = useState("");
  const [rejectionSubmitting, setRejectionSubmitting] = useState(false);

  // New Room State
  const [newRoomName, setNewRoomName] = useState("");
  const [newHotelId, setNewHotelId] = useState("");
  const [newCategory, setNewCategory] = useState<Room["category"]>("Deluxe AC");
  const [newBedType, setNewBedType] = useState("king");
  const [newPrice, setNewPrice] = useState("");
  const [newRoomNumber, setNewRoomNumber] = useState("");

  const searchInputId = useId();

  const formatDisplayDateTime = (value?: string) => {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  };

  const formatRevenueCurrency = (value: string) => {
    const amount = Number(value);
    return Number.isFinite(amount)
      ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount)
      : "Revenue unavailable";
  };

  const formatRevenueMonth = (value: string) => {
    const [year, month] = value.split("-").map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  };

  const handleApproveHotel = async (hotel: (typeof adminHotels)[number]) => {
    setHotelApprovalId(hotel.id);
    try {
      await adminApi.approveHotel(hotel.id);
      setAdminHotels((current) =>
        current.map((item) =>
          String(item.id) === String(hotel.id) ? { ...item, status: "active" } : item,
        ),
      );
      notify(`${hotel.name} approved.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not approve this hotel.");
    } finally {
      setHotelApprovalId(null);
    }
  };

  const handleApproveKyc = async (item: AdminKYCItem) => {
    setKycProcessingId(item.id);
    try {
      await adminApi.approveKYC(item.id);
      setKycPending((current) => current.filter((entry) => entry.id !== item.id));
      notify(`KYC approved for ${item.user_name || item.user_id}. Approve the vendor application above to activate their portal.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not approve this KYC.");
    } finally {
      setKycProcessingId(null);
    }
  };

  const requestKycRejection = (item: AdminKYCItem) => {
    setRejectionTarget({
      kind: "kyc",
      id: item.id,
      name: item.user_name || `User ${item.user_id}`,
    });
    setRejectionReason("");
    setRejectionError("");
  };

  const requestVendorRejection = (vendor: AdminVendor) => {
    setRejectionTarget({
      kind: "vendor",
      id: vendor.id,
      name: vendor.business_name,
    });
    setRejectionReason("");
    setRejectionError("");
  };

  const handleConfirmRejection = async () => {
    if (!rejectionTarget) return;
    const reason = rejectionReason.trim();
    if (reason.length < 3) {
      setRejectionError("Enter a rejection reason (at least 3 characters).");
      return;
    }

    setRejectionSubmitting(true);
    if (rejectionTarget.kind === "kyc") {
      setKycProcessingId(rejectionTarget.id);
    }
    try {
      if (rejectionTarget.kind === "kyc") {
        await adminApi.rejectKYC(rejectionTarget.id, reason);
        setKycPending((current) =>
          current.filter((entry) => entry.id !== rejectionTarget.id)
        );
        notify(`Rejected KYC for ${rejectionTarget.name}`);
      } else {
        await adminApi.rejectVendor(rejectionTarget.id, reason);
        setVendorRows((current) =>
          current.map((row) =>
            row.id === rejectionTarget.id
              ? { ...row, status: "rejected", rejection_reason: reason }
              : row
          )
        );
        setAdminVendorRows((current) =>
          current.map((row) =>
            row.id === rejectionTarget.id
              ? { ...row, status: "rejected", rejection_reason: reason }
              : row
          )
        );
        notify(`Rejected vendor ${rejectionTarget.name}`);
      }
      setRejectionTarget(null);
      setRejectionReason("");
      setRejectionError("");
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Could not submit the rejection.";
      setRejectionError(message);
      notify(message);
    } finally {
      setKycProcessingId(null);
      setRejectionSubmitting(false);
    }
  };

  const handleCheckInVerification = async (
    bookingId: string,
    decision: "verified" | "rejected",
  ) => {
    setCheckInReviewBookingId(bookingId);
    try {
      await adminApi.updateCheckInVerification(bookingId, decision);
      setAdminBookingRows((current) =>
        current?.map((booking) =>
          booking.id === bookingId
            ? {
                ...booking,
                checkInVerificationStatus: decision,
                ...(decision === "verified" ? { status: "Checked In" } : {}),
              }
            : booking
        ) ?? null
      );
      notify(
        decision === "verified"
          ? `Check-in verified for booking ${bookingId}.`
          : `Check-in rejected for booking ${bookingId}.`
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not update check-in verification."
      );
    } finally {
      setCheckInReviewBookingId(null);
    }
  };

  const updateBookingStatus = (
    bookingId: string,
    status: Booking["status"],
  ) => {
    onUpdateBookingStatus(bookingId, status);
    setAdminBookingRows((current) =>
      current?.map((booking) =>
        booking.id === bookingId ? { ...booking, status } : booking
      ) ?? null
    );
  };

  const refreshApprovalQueues = useCallback(async (isMounted: () => boolean = () => true) => {
    const [vendors, pendingKyc] = await Promise.all([
      adminApi.getVendors(),
      adminApi.getPendingKYC(),
    ]);
    if (!isMounted()) return;

    const rows = vendors as unknown as AdminVendor[];
    setAdminVendorRows(rows);
    setVendorRows(rows);
    setKycPending(pendingKyc);
  }, []);

  useEffect(() => {
    let active = true;

    adminApi.getAdminBookings()
      .then((items) => {
        if (active) setAdminBookingRows(items);
      })
      .catch((error: Error) => notify(`Could not load bookings: ${error.message}`));

    adminApi.getAdminHotels()
      .then((items) => {
        if (active) {
          setAdminHotels(items.map((item) => ({
            id: item.id as string | number,
            name: String(item.name || "Hotel"),
            vendor_name: String(item.vendor_name || "—"),
            address: String(item.address || ""),
            status: String(item.status || "inactive"),
            images: Array.isArray(item.images) ? item.images as string[] : [],
            room_count: Number(item.room_count || 0),
          })));
        }
      })
      .catch((error: Error) => notify(`Could not load hotels: ${error.message}`));

    void refreshApprovalQueues(() => active).catch((error: Error) =>
      notify(`Could not load vendor uploads: ${error.message}`)
    );

    cityApi.getCities()
      .then((items) => {
        if (active) setAdminCities(items);
      })
      .catch((error: Error) => notify(`Could not load cities: ${error.message}`));

    return () => {
      active = false;
    };
  }, [notify, refreshApprovalQueues]);

  useEffect(() => {
    if (!selectedRevenueVendor) return;

    let active = true;
    const [yearText, monthText] = revenueMonth.split("-");
    setVendorRevenue(null);
    setVendorRevenueError("");
    setVendorRevenueLoading(true);

    adminApi.getVendorMonthlyRevenue(
      selectedRevenueVendor.id,
      Number(yearText),
      Number(monthText),
    )
      .then((revenue) => {
        if (active) {
          setVendorRevenue({
            total_revenue: String(revenue.total_revenue ?? ""),
            total_paid_bookings: Number(revenue.total_paid_bookings ?? 0),
            monthly_revenue: String(revenue.monthly_revenue ?? ""),
            monthly_paid_bookings: Number(revenue.monthly_paid_bookings ?? 0),
          });
        }
      })
      .catch((error: Error) => {
        if (active) {
          setVendorRevenueError(error.message || "Could not load monthly revenue.");
        }
      })
      .finally(() => {
        if (active) setVendorRevenueLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedRevenueVendor, revenueMonth]);

  useEffect(() => {
    if (!selectedRevenueVendor) return;

    let active = true;
    setVendorDetails(null);
    setVendorDetailsError("");
    setVendorDetailsLoading(true);

    adminApi.getVendorDetails(selectedRevenueVendor.id)
      .then((details) => {
        if (active) setVendorDetails(details);
      })
      .catch((error: Error) => {
        if (active) {
          setVendorDetailsError(error.message || "Could not load hotelier details.");
        }
      })
      .finally(() => {
        if (active) setVendorDetailsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedRevenueVendor]);

  // Metrics
  const visibleBookings = adminBookingRows ?? bookings;
  const visibleRooms = [...createdRooms, ...rooms];
  const availableHotels = [...adminHotels, ...rooms.reduce<Array<{ id: string | number; name: string }>>(
    (hotels, room) => {
      if (!room.isDemo && room.hotel_id !== undefined && !hotels.some((hotel) => hotel.id === room.hotel_id)) {
        hotels.push({ id: room.hotel_id, name: room.hotelName || "Hotel" });
      }
      return hotels;
    },
    []
  )].filter((hotel, index, hotels) =>
    hotels.findIndex((item) => String(item.id) === String(hotel.id)) === index
  );
  const activeBookingsCount = visibleBookings.filter((b) => b.status === "Confirmed" || b.status === "Ongoing" || b.status === "Checked In").length;

  // Filtered Lists
  const filteredRooms = visibleRooms.filter((r) =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.locality || r.city || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.hotelName || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredBookings = visibleBookings.filter((b) =>
    b.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (b.roomName && b.roomName.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (b.carName && b.carName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleHotelImageChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (hotelImageFiles.length + files.length > 8) {
      setHotelFormError("Upload up to 8 hotel photos.");
      return;
    }

    if (files.some((file) =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )) {
      setHotelFormError("Choose JPG, PNG, or WEBP photos up to 5 MB each.");
      return;
    }

    setHotelFormError("");
    setHotelImageFiles((current) => [...current, ...files]);
  };

  const handleRoomImageChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (newRoomImageFiles.length + files.length > 8) {
      notify("Upload up to 8 room photos.");
      return;
    }

    if (files.some((file) =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )) {
      notify("Choose JPG, PNG, or WEBP photos up to 5 MB each.");
      return;
    }

    setNewRoomImageFiles((current) => [...current, ...files]);
  };

  const handleCreateHotel = async (event: React.FormEvent) => {
    event.preventDefault();
    setHotelFormError("");

    if (hotelImageFiles.length < 4) {
      setHotelFormError("Upload at least 4 hotel photos.");
      return;
    }

    setHotelSubmitting(true);
    try {
      const created = await adminApi.createAdminHotelWithImages({
        vendor_id: Number(newHotelVendorId),
        name: newHotelName.trim(),
        description: newHotelDescription.trim() || undefined,
        city_id: Number(newHotelCityId),
        location_id: Number(newHotelLocationId),
        address: newHotelAddress.trim(),
        contact_mobile: newHotelContactMobile.trim() || undefined,
        contact_email: newHotelContactEmail.trim() || undefined,
        images: [],
      }, hotelImageFiles);

      const hotel = {
        id: created.id as string | number,
        name: String(created.name || newHotelName.trim()),
        address: String(created.address || newHotelAddress.trim()),
        status: created.is_active ? "active" : "inactive",
        images: Array.isArray(created.images) ? created.images as string[] : [],
        room_count: 0,
      };
      setAdminHotels((current) => [hotel, ...current]);
      setNewHotelId(String(hotel.id));
      setAddHotelOpen(false);
      setNewHotelName("");
      setNewHotelAddress("");
      setNewHotelDescription("");
      setNewHotelContactMobile("");
      setNewHotelContactEmail("");
      setNewHotelVendorId("");
      setNewHotelCityId("");
      setNewHotelLocationId("");
      setAdminLocations([]);
      setHotelImageFiles([]);
      notify(`${hotel.name} created with ${hotelImageFiles.length} photos.`);
    } catch (error) {
      setHotelFormError(error instanceof Error ? error.message : "Could not create hotel.");
    } finally {
      setHotelSubmitting(false);
    }
  };

  const handleHotelCityChange = async (cityId: string) => {
    setNewHotelCityId(cityId);
    setNewHotelLocationId("");
    setAdminLocations([]);
    if (!cityId) return;

    try {
      setAdminLocations(await locationApi.getLocationsByCity(cityId));
    } catch (error) {
      setHotelFormError(error instanceof Error ? error.message : "Could not load localities.");
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !newHotelId || !Number(newPrice)) {
      notify("Select a hotel, enter a room name, and set a valid price");
      return;
    }
    if (newRoomImageFiles.length < 4) {
      notify("Upload at least 4 room photos.");
      return;
    }
    try {
      const images = await Promise.all(
        newRoomImageFiles.map((file) => adminApi.uploadImage(file, Number(newHotelId))),
      );
      const created = await adminApi.createAdminRoom({
        hotel_id: Number(newHotelId),
        room_name: newRoomName.trim(),
        room_number: newRoomNumber.trim(),
        room_type: newCategory === "Deluxe AC" ? "deluxe" : newCategory === "Executive Suite" ? "suite" : newCategory === "Family Suite" ? "family" : newCategory === "Presidential King" ? "presidential" : "single",
        bed_type: newBedType.toLowerCase().replace(" bed", ""),
        capacity: 2,
        total_rooms: 1,
        price_per_night: Number(newPrice),
        amenities: ["Air Conditioning", "Free Wi-Fi", "Geyser 24h", "LED TV"],
        images,
      });
      const selectedHotel = availableHotels.find((hotel) => String(hotel.id) === newHotelId);
      setCreatedRooms((current) => [{
        id: String(created.id || `admin-${Date.now()}`),
        hotel_id: newHotelId,
        name: newRoomName.trim(),
        roomNumber: newRoomNumber.trim(),
        hotelName: selectedHotel?.name || "Hotel",
        category: newCategory,
        bedType: newBedType,
        occupancy: 2,
        priceNight: Number(newPrice),
        status: "Available",
        amenities: ["Air Conditioning", "Free Wi-Fi", "Geyser 24h", "LED TV"],
        rating: 0,
        image: images[0],
        sides: {
          bed: images[0],
          bathroom: images[1],
          view: images[2],
          interior: images[3],
        },
        priceHr: 0,
      }, ...current]);
      setAddRoomOpen(false);
      setNewRoomName("");
      setNewPrice("");
      setNewRoomNumber("");
      setNewRoomImageFiles([]);
      notify(`Admin: Added ${newRoomName.trim()} with ${images.length} photos`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not create room");
    }
  };

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar__brand">
          <span className="brand-logo"><Hotel /></span>
          <div>
            <strong>RoomsInDelhi</strong>
            <small>Operations Admin</small>
          </div>
        </div>

        <nav className="admin-sidebar__nav">
          {ADMIN_SIDEBAR_LINKS.map((link) => {
            const Icon = link.icon;
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                className={`sidebar-link ${isActive ? "is-active" : ""}`}
                onClick={() => {
                  setActiveTab(link.id);
                  setSearchQuery("");
                }}
              >
                <Icon fontSize="small" />
                <span>{link.label}</span>
                {link.id === "bookings" && (
                  <span className="badge-count">{activeBookingsCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar__footer">
          <button className="sidebar-switch-btn" onClick={onOpenVendor}>
            <Storefront fontSize="small" /> Hotelier Portal
          </button>
          <button className="sidebar-switch-btn is-back" onClick={onBackToCustomer}>
            <ArrowBack fontSize="small" /> Back to Guest Site
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="admin-content">
        {/* Top Header */}
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <h1 className="admin-title">
              {ADMIN_SIDEBAR_LINKS.find((l) => l.id === activeTab)?.label || "Admin Panel"}
            </h1>
            <span className="admin-env-pill">Delhi Hospitality Gateway</span>
          </div>

          <div className="admin-topbar__right">
            <TextField
              id={searchInputId}
              size="small"
              placeholder="Search ID, hotel, guest..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="admin-search-input"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />

            <div className="admin-user-pill">
              <div className="admin-avatar">AD</div>
              <div>
                <strong>Super Admin</strong>
                <small>{adminEmail}</small>
              </div>
            </div>
          </div>
        </header>

        {/* Tab 1: Analytics / Dashboard */}
        {activeTab === "analytics" && (
          <div className="admin-pane">
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Gross Booking Volume</span>
                <strong>—</strong>
                <small className="kpi-trend">Not available in this panel</small>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Platform Commission</span>
                <strong className="kpi-accent">—</strong>
                <small className="kpi-trend">Not available in this panel</small>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Hotelier Disbursed</span>
                <strong>—</strong>
                <small className="kpi-trend">Payout records are not connected</small>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Total Bookings</span>
                <strong>{visibleBookings.length}</strong>
                <small className="kpi-trend">Bookings shown in this panel</small>
              </div>
            </div>

            <div className="analytics-split">
              <div className="analytics-card">
                <div className="analytics-card__head">
                  <h3>Delhi Locality Revenue Distribution</h3>
                </div>
                <p className="admin-empty-state">Locality-level revenue is not available from the analytics API.</p>
              </div>

              <div className="analytics-card">
                <div className="analytics-card__head">
                  <h3>Recent Hotel Activity</h3>
                </div>
                <p className="admin-empty-state">No activity feed is connected to the admin panel.</p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Rooms & Hotels Inventory Management */}
        {activeTab === "cars" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Rooms &amp; Hotels Inventory ({filteredRooms.length} rooms)</h3>
                <p>Manage hotel properties and their room listings from one place.</p>
              </div>
              <div className="inventory-toolbar-actions">
                <Button
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => setAddRoomOpen(true)}
                  className="action-btn"
                >
                  Add Hotel Room
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => {
                    setHotelFormError("");
                    setAddHotelOpen(true);
                  }}
                  className="action-btn"
                >
                  Add Hotel
                </Button>
              </div>
            </div>

            <section className="admin-hotel-inventory">
              <div className="table-controls">
                <div>
                  <h3>Hotel Listings ({adminHotels.length})</h3>
                  <p>Hotels available to manage in the admin inventory.</p>
                </div>
              </div>
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Hotel</th>
                      <th>Address</th>
                      <th>Hotelier</th>
                      <th>Rooms</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminHotels.map((hotel) => (
                      <tr key={hotel.id}>
                        <td>
                          <div className="car-cell">
                            {hotel.images?.[0] ? (
                              <img src={hotel.images[0]} alt={hotel.name} />
                            ) : (
                              <div className="admin-hotel-placeholder"><Hotel fontSize="small" /></div>
                            )}
                            <div>
                              <strong>{hotel.name}</strong>
                              <small>Hotel ID: {hotel.id} · {hotel.images?.length ?? 0} photos</small>
                            </div>
                          </div>
                        </td>
                        <td>{hotel.address || "Address unavailable"}</td>
                        <td>{hotel.vendor_name}</td>
                        <td>
                          {visibleRooms.filter((room) => String(room.hotel_id) === String(hotel.id)).length}
                        </td>
                        <td>
                          <Chip
                            label={hotel.status}
                            size="small"
                            color={hotel.status === "active" ? "success" : "default"}
                          />
                        </td>
                        <td>
                          <div className="row-actions">
                            {hotel.status !== "active" && (
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<Check />}
                                disabled={hotelApprovalId === hotel.id}
                                onClick={() => void handleApproveHotel(hotel)}
                              >
                                Approve
                              </Button>
                            )}
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<Add />}
                              onClick={() => {
                                setNewHotelId(String(hotel.id));
                                setAddRoomOpen(true);
                              }}
                            >
                              List room
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {adminHotels.length === 0 && (
                      <tr>
                        <td colSpan={6} className="admin-table-empty">No hotel properties listed yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="table-controls admin-room-list-heading">
              <div>
                <h3>Room Listings ({filteredRooms.length})</h3>
                <p>Current room inventory and availability.</p>
              </div>
            </div>
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Room Details</th>
                    <th>Locality / Hotel</th>
                    <th>Nightly Tariff</th>
                    <th>Bed &amp; Category</th>
                    <th>Hotelier Partner</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRooms.map((room) => {
                    const roomStatus = String(room.status || "").toLowerCase();
                    const isCleaning = roomStatus === "maintenance" || roomStatus === "cleaning";
                    const isAvailable = roomStatus === "available";

                    return (
                    <tr key={room.id || room.name}>
                      <td>
                        <div className="car-cell">
                          <img src={room.image} alt={room.name} />
                          <div>
                            <strong>{room.name}</strong>
                            <small>{room.roomNumber || "—"} · {room.category || "—"}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{room.locality || room.city || "—"}</strong>
                        <small>{room.hotelName || "—"}</small>
                      </td>
                      <td>
                        <strong className="rate-val">{room.priceNight ? `₹${room.priceNight.toLocaleString("en-IN")}/night` : "—"}</strong>
                      </td>
                      <td>
                        <span>{room.bedType || "—"}</span>
                      </td>
                      <td>
                        <span>{room.hostName || "—"}</span>
                      </td>
                      <td>
                        <Chip
                          label={isCleaning ? "Cleaning" : isAvailable ? "Available" : room.status || "Unknown"}
                          size="small"
                          color={isCleaning ? "warning" : isAvailable ? "success" : "default"}
                        />
                      </td>
                      <td>
                        <div className="row-actions">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => {
                              if (room.id) onDeleteRoom(room.id);
                              notify(`Deleted ${room.name} from inventory`);
                            }}
                          >
                            <DeleteOutlined fontSize="small" />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                  {filteredRooms.length === 0 && (
                    <tr><td colSpan={7} className="admin-table-empty">No room records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Bookings Management */}
        {activeTab === "bookings" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Guest Reservations ({filteredBookings.length} total)</h3>
                <p>Verify hotelier check-in requests and manage guest reservations.</p>
              </div>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Booking ID</th>
                    <th>Room Reserved</th>
                    <th>Primary Guest</th>
                    <th>Stay Window</th>
                    <th>Stay Plan</th>
                    <th>Total Tariff</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.id}</strong>
                        <small>
                          Booked: {b.createdAt
                            ? formatDisplayDateTime(b.createdAt)
                            : "Date unavailable"}
                        </small>
                      </td>
                      <td>
                        <div className="car-cell">
                          <img src={b.roomImage || b.carImage} alt={b.roomName || b.carName} />
                          <div>
                            <strong>{b.roomName || b.carName}</strong>
                            <small>{b.locality || b.city || "—"}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{b.guestName || "—"}</strong>
                        <small>{b.guestPhone || "—"}</small>
                        <small>{b.guestEmail || "Email unavailable"}</small>
                      </td>
                      <td>
                        <span>{b.checkIn ? new Date(b.checkIn).toLocaleDateString() : b.pickup ? new Date(b.pickup).toLocaleDateString() : "—"}</span>
                        <small>{b.nights > 0 ? `${b.nights} Night(s)` : "—"}</small>
                      </td>
                      <td>
                        <span>{b.mealPlan === "breakfast" ? "Breakfast Included" : b.mealPlan ? String(b.mealPlan) : "—"}</span>
                      </td>
                      <td>
                        <strong className="total-cell">₹{b.total.toLocaleString("en-IN")}</strong>
                      </td>
                      <td>
                        <span className={`status-pill status-${b.status.toLowerCase().replace(" ", "-")}`}>
                          {b.status}
                        </span>
                        {b.checkInVerificationStatus &&
                          b.checkInVerificationStatus !== "not_requested" && (
                            <small className="check-in-review-status">
                              {b.checkInVerificationStatus === "pending_admin"
                                ? "Check-in awaiting verification"
                                : b.checkInVerificationStatus === "verified"
                                  ? "Check-in verified"
                                  : "Check-in rejected"}
                            </small>
                          )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {b.checkInVerificationStatus === "pending_admin" && (
                            <>
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                disabled={checkInReviewBookingId !== null}
                                onClick={() => void handleCheckInVerification(b.id, "verified")}
                              >
                                {checkInReviewBookingId === b.id ? "Verifying..." : "Verify check-in"}
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                disabled={checkInReviewBookingId !== null}
                                onClick={() => void handleCheckInVerification(b.id, "rejected")}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          {b.status === "Confirmed" && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="success"
                              onClick={() => {
                                updateBookingStatus(b.id, "Checked In");
                                notify(`Booking ${b.id} marked as Checked In`);
                              }}
                            >
                              Check-In
                            </Button>
                          )}
                          {(b.status === "Checked In" || b.status === "Ongoing") && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="primary"
                              onClick={() => {
                                updateBookingStatus(b.id, "Checked Out");
                                notify(`Booking ${b.id} marked as Checked Out`);
                              }}
                            >
                              Check-Out
                            </Button>
                          )}
                          {b.status !== "Cancelled" && (
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => {
                                updateBookingStatus(b.id, "Cancelled");
                                notify(`Booking ${b.id} has been Cancelled`);
                              }}
                            >
                              <Close fontSize="small" />
                            </IconButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredBookings.length === 0 && (
                    <tr><td colSpan={8} className="admin-table-empty">No booking records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Vendors / Hoteliers Directory */}
        {activeTab === "vendors" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Partner Hotels &amp; Hoteliers ({vendorRows.length})</h3>
                <p>KYC documents, hotel listings, and partner revenue share accounts.</p>
              </div>
              <Button
                size="small"
                variant="outlined"
                onClick={() => {
                  void refreshApprovalQueues().catch((error: Error) =>
                    notify(`Could not refresh vendor uploads: ${error.message}`)
                  );
                }}
              >
                Refresh uploads
              </Button>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Hotelier Name</th>
                    <th>Property / City</th>
                    <th>KYC Status</th>
                    <th>ID Photos</th>
                    <th>Listed Rooms</th>
                    <th>Total Revenue</th>
                    <th>Pending Payout</th>
                    <th>Bank Account</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vendorRows.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <button
                          type="button"
                          className="vendor-name-button"
                          onClick={() => setSelectedRevenueVendor(v)}
                        >
                          {v.user_name}
                        </button>
                        <small>{v.phone} · {v.email}</small>
                      </td>
                      <td>
                        <strong>{v.business_name}</strong>
                        <small>User ID: {v.user_id}</small>
                        <small>Applied: {formatDisplayDateTime(v.created_at)}</small>
                      </td>
                      <td>
                        <Chip
                          label={v.status}
                          size="small"
                          color={v.status === "approved" ? "success" : v.status === "rejected" ? "error" : "warning"}
                        />
                        {v.status === "rejected" && v.rejection_reason && (
                          <small>{v.rejection_reason}</small>
                        )}
                      </td>
                      <td>
                        <div className="kyc-photo-list">
                          {(v.kyc_documents ?? []).map((document) => {
                            const frontUrl = document.document_url || document.front_url;
                            const backUrl = document.back_document_url || document.back_url;
                            return (
                              <div className="kyc-photo-pair" key={document.id}>
                                {frontUrl && (
                                  <button
                                    type="button"
                                    className="kyc-photo-thumb"
                                    onClick={() => setSelectedKycPreview(document)}
                                    aria-label={`View front and back ID photos for ${v.user_name}`}
                                  >
                                    <img src={frontUrl} alt="ID front" />
                                    <span>Front</span>
                                  </button>
                                )}
                                {backUrl && (
                                  <button
                                    type="button"
                                    className="kyc-photo-thumb"
                                    onClick={() => setSelectedKycPreview(document)}
                                    aria-label={`View front and back ID photos for ${v.user_name}`}
                                  >
                                    <img src={backUrl} alt="ID back" />
                                    <span>Back</span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          {!v.kyc_documents?.some((document) =>
                            document.document_url || document.front_url ||
                            document.back_document_url || document.back_url
                          ) && (
                            <span className="kyc-photo-unavailable">No ID photos</span>
                          )}
                        </div>
                      </td>
                      <td className="vendor-data-unavailable">Not available</td>
                      <td className="vendor-data-unavailable">Click hotelier name</td>
                      <td className="vendor-data-unavailable">Not available</td>
                      <td className="vendor-data-unavailable">Not available</td>
                      <td>
                        {v.status === "pending" ? (
                          <div className="row-actions">
                            <Button size="small" variant="contained" color="success" onClick={() => adminApi.approveVendor(v.id)
                              .then(() => {
                                setVendorRows((current) => current.map((row) => row.id === v.id ? { ...row, status: "approved" } : row));
                                setAdminVendorRows((current) => current.map((row) => row.id === v.id ? { ...row, status: "approved" } : row));
                                notify(`Approved vendor ${v.business_name}`);
                              })
                              .catch((err: Error) => notify(err.message))}>
                              Approve
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              onClick={() => requestVendorRejection(v)}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                  {vendorRows.length === 0 && (
                    <tr><td colSpan={9} className="admin-table-empty">No hotelier records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pending KYC Sub-Section */}
            <section className="pending-kyc-section">
              <div className="table-controls">
                <div>
                  <h3>Pending Hotelier KYC Verifications ({kycPending.length})</h3>
                  <p>Review both sides of each ID. Approving KYC is separate from activating the vendor application.</p>
                </div>
              </div>

              {kycPending.length > 0 ? (
                <div className="pending-kyc-list">
                  {kycPending.map((item) => {
                    const frontUrl = item.document_url || item.front_url;
                    const backUrl = item.back_document_url || item.back_url;
                    const isProcessing = kycProcessingId === item.id;

                    return (
                      <article className="pending-kyc-card" key={item.id}>
                        <div className="pending-kyc-card__header">
                          <div>
                            <h4>{item.user_name || `User ${item.user_id}`}</h4>
                            <p>{item.business_name || "Vendor application"}</p>
                            <p>{item.phone || "Phone unavailable"} · {item.email || "Email unavailable"}</p>
                          </div>
                          <Chip label="Pending review" size="small" color="warning" />
                        </div>

                        <div className="pending-kyc-card__body">
                          <dl className="pending-kyc-details">
                            <div>
                              <dt>Document type</dt>
                              <dd>{item.document_type || item.type || "ID proof"}</dd>
                            </div>
                            <div>
                              <dt>Document number</dt>
                              <dd>{item.document_number || item.doc_number || "Not provided"}</dd>
                            </div>
                            <div>
                              <dt>Submitted</dt>
                              <dd>{formatDisplayDateTime(item.submitted_at || item.created_at)}</dd>
                            </div>
                          </dl>

                          <div className="pending-kyc-photos">
                            <span className="pending-kyc-label">ID photos</span>
                            <div className="kyc-photo-pair">
                              {frontUrl ? (
                                <button
                                  type="button"
                                  className="kyc-photo-thumb"
                                  onClick={() => setSelectedKycPreview(item)}
                                  aria-label={`Preview front and back photos for ${item.user_name || item.user_id}`}
                                >
                                  <img src={frontUrl} alt="ID front" />
                                  <span>Front · Preview</span>
                                </button>
                              ) : (
                                <span className="kyc-photo-unavailable">Front photo missing</span>
                              )}
                              {backUrl ? (
                                <button
                                  type="button"
                                  className="kyc-photo-thumb"
                                  onClick={() => setSelectedKycPreview(item)}
                                  aria-label={`Preview front and back photos for ${item.user_name || item.user_id}`}
                                >
                                  <img src={backUrl} alt="ID back" />
                                  <span>Back · Preview</span>
                                </button>
                              ) : (
                                <span className="kyc-photo-unavailable">Back photo not uploaded</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="pending-kyc-card__actions">
                          <Button
                            variant="contained"
                            color="success"
                            startIcon={<Check fontSize="small" />}
                            disabled={kycProcessingId !== null || !frontUrl}
                            title={!frontUrl ? "A front-side photo is required before approval." : undefined}
                            onClick={() => void handleApproveKyc(item)}
                          >
                            {isProcessing ? "Processing..." : "Approve KYC"}
                          </Button>
                          <Button
                            variant="outlined"
                            color="error"
                            startIcon={<Close fontSize="small" />}
                            disabled={kycProcessingId !== null}
                            onClick={() => requestKycRejection(item)}
                          >
                            Reject
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="pending-kyc-empty">
                  <Check aria-hidden="true" />
                  <strong>All caught up</strong>
                  <span>No pending hotelier KYC verifications right now.</span>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 5: Payments Ledger */}
        {activeTab === "payments" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Payment Transactions &amp; Gateway Logs</h3>
                <p>Auditable logs of every UPI, Card, NetBanking and Razorpay hotel transaction.</p>
              </div>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Tx ID &amp; Ref</th>
                    <th>Booking Reference</th>
                    <th>Customer Name</th>
                    <th>Channel</th>
                    <th>Gross Amount</th>
                    <th>Platform Fee</th>
                    <th>Hotelier Share</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td colSpan={9} className="admin-table-empty">No live payment records are available from the admin API.</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 6: Users */}
        {activeTab === "users" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Registered Guests</h3>
                <p>Customer accounts, verified identity proofs, and booking records.</p>
              </div>
            </div>
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Guest Name &amp; Email</th>
                    <th>Phone / Mobile</th>
                    <th>ID Proof Status</th>
                    <th>Role</th>
                    <th>KYC Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: "36px", color: "var(--muted)" }}>
                      Guest records are not loaded in this panel.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 7: Reviews */}
        {activeTab === "reviews" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Guest Reviews &amp; Moderation</h3>
                <p>Review moderation records.</p>
              </div>
            </div>
            <p className="admin-empty-state">No review records are connected to the admin API.</p>
          </div>
        )}

        {/* Tab 8: Blogs & Delhi Guides */}
        {activeTab === "blogs" && (
          <div className="admin-pane">
            <div className="table-controls">
              <div>
                <h3>Delhi Travel Guides &amp; Hotel Recommendations</h3>
                <p>Travel guide management.</p>
              </div>
            </div>
            <p className="admin-empty-state">No travel guides are available in the admin system.</p>
          </div>
        )}
      </div>

      <Dialog
        open={selectedKycPreview !== null}
        onClose={() => setSelectedKycPreview(null)}
        maxWidth="md"
        fullWidth
        className="admin-kyc-preview"
      >
        <IconButton
          className="modal-close"
          onClick={() => setSelectedKycPreview(null)}
          aria-label="Close ID photo preview"
        >
          <Close fontSize="small" />
        </IconButton>
        <DialogContent>
          <h3>{selectedKycPreview?.document_type || selectedKycPreview?.type || "ID proof"} photos</h3>
          <p className="modal-sub">
            {selectedKycPreview?.user_name || `User ${selectedKycPreview?.user_id}`}
          </p>
          <div className="kyc-photo-preview-grid">
            <section>
              <h4>Front side</h4>
              {selectedKycPreview && (selectedKycPreview.document_url || selectedKycPreview.front_url) ? (
                <img
                  src={selectedKycPreview.document_url || selectedKycPreview.front_url}
                  alt="Front side of identity document"
                />
              ) : (
                <p className="kyc-photo-unavailable">Front photo is unavailable.</p>
              )}
            </section>
            <section>
              <h4>Back side</h4>
              {selectedKycPreview && (selectedKycPreview.back_document_url || selectedKycPreview.back_url) ? (
                <img
                  src={selectedKycPreview.back_document_url || selectedKycPreview.back_url}
                  alt="Back side of identity document"
                />
              ) : (
                <p className="kyc-photo-unavailable">No back photo was uploaded.</p>
              )}
            </section>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Hotel Modal */}
      <Dialog
        open={addHotelOpen}
        onClose={() => !hotelSubmitting && setAddHotelOpen(false)}
        maxWidth="lg"
        fullWidth
        className="admin-modal admin-hotel-create-dialog"
      >
        <IconButton
          className="modal-close"
          onClick={() => setAddHotelOpen(false)}
          disabled={hotelSubmitting}
        >
          <Close fontSize="small" />
        </IconButton>
        <DialogContent>
          <form onSubmit={handleCreateHotel} className="property-create-layout">
            <PropertyCreatePreview
              name={newHotelName}
              city={adminCities.find((city) => String(city.id) === newHotelCityId)?.name ?? ""}
              locality={adminLocations.find((location) => String(location.id) === newHotelLocationId)?.name ?? ""}
              images={hotelImageFiles}
              onImageChange={handleHotelImageChange}
              onRemoveImage={(index) =>
                setHotelImageFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))
              }
              disabled={hotelSubmitting}
            />
            <div className="property-create-fields">
              <h3>List a new property</h3>
              <p>Property details and photos are saved to the hotel backend for guest listings.</p>
              <TextField
                label="Property name"
                required
                fullWidth
                value={newHotelName}
                onChange={(event) => setNewHotelName(event.target.value)}
              />
              <TextField
                select
                label="Approved vendor"
                required
                fullWidth
                value={newHotelVendorId}
                onChange={(event) => setNewHotelVendorId(event.target.value)}
              >
                {adminVendorRows
                  .filter((vendor) => vendor.status.toLowerCase() === "approved")
                  .map((vendor) => (
                    <MenuItem key={vendor.id} value={vendor.id}>
                      {vendor.business_name}
                    </MenuItem>
                  ))}
              </TextField>
              <div className="property-create-field-row">
                <TextField
                  select
                  label="City"
                  required
                  value={newHotelCityId}
                  onChange={(event) => void handleHotelCityChange(event.target.value)}
                >
                  {adminCities.map((city) => (
                    <MenuItem key={city.id} value={city.id}>
                      {city.name}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Area / locality"
                  required
                  disabled={!adminLocations.length}
                  value={newHotelLocationId}
                  onChange={(event) => setNewHotelLocationId(event.target.value)}
                >
                  {adminLocations.map((location) => (
                    <MenuItem key={location.id} value={location.id}>
                      {location.name}
                    </MenuItem>
                  ))}
                </TextField>
              </div>
              <TextField
                label="Full address"
                required
                multiline
                minRows={2}
                value={newHotelAddress}
                onChange={(event) => setNewHotelAddress(event.target.value)}
              />
              <TextField
                label="Description"
                multiline
                minRows={2}
                value={newHotelDescription}
                onChange={(event) => setNewHotelDescription(event.target.value)}
              />
              <div className="property-create-field-row">
                <TextField
                  label="Contact mobile"
                  type="tel"
                  value={newHotelContactMobile}
                  onChange={(event) => setNewHotelContactMobile(event.target.value)}
                />
                <TextField
                  label="Contact email"
                  type="email"
                  value={newHotelContactEmail}
                  onChange={(event) => setNewHotelContactEmail(event.target.value)}
                />
              </div>
              {hotelFormError && <p className="property-create-error" role="alert">{hotelFormError}</p>}
              <Button type="submit" variant="contained" fullWidth disabled={hotelSubmitting}>
                {hotelSubmitting ? "Saving hotel..." : "Create property"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Room Modal */}
      <Dialog open={addRoomOpen} onClose={() => setAddRoomOpen(false)} maxWidth="sm" fullWidth className="admin-modal">
        <IconButton className="modal-close" onClick={() => setAddRoomOpen(false)}>
          <Close fontSize="small" />
        </IconButton>
        <DialogContent>
          <h3>Add New Hotel Room to Inventory</h3>
          <p className="modal-sub">Add a verified room directly into RoomsInDelhi active listings.</p>

          <form onSubmit={handleCreateRoom} className="admin-add-form">
            <TextField
              label="Room Category / Name"
              size="small"
              fullWidth
              required
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
            />

            <div className="form-split">
              <TextField select label="Hotel / Property" size="small" fullWidth required value={newHotelId} onChange={(e) => setNewHotelId(e.target.value)}>
                {availableHotels.map((hotel) => <MenuItem key={hotel.id} value={hotel.id}>{hotel.name}</MenuItem>)}
              </TextField>

              <TextField
                select
                label="Category"
                size="small"
                fullWidth
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as Room["category"])}
              >
                {["Deluxe AC", "Executive Suite", "Budget Room", "Presidential King", "Family Suite"].map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </TextField>
            </div>

            <div className="form-split">
              <TextField
                select
                label="Bed Type"
                size="small"
                fullWidth
                value={newBedType}
                onChange={(e) => setNewBedType(e.target.value)}
              >
                {[["king", "King Bed"], ["queen", "Queen Bed"], ["twin", "Twin Beds"], ["double", "Double Bed"], ["single", "Single Bed"]].map(([value, label]) => (
                  <MenuItem key={value} value={value}>{label}</MenuItem>
                ))}
              </TextField>

              <TextField
                label="Price Per Night (₹)"
                type="number"
                size="small"
                fullWidth
                required
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                inputProps={{ min: 1 }}
              />
            </div>

            <div className="form-split">
              <TextField
                label="Room Number / Identifier"
                size="small"
                fullWidth
                required
                value={newRoomNumber}
                onChange={(e) => setNewRoomNumber(e.target.value)}
              />
            </div>

            <div>
              <p>
                Upload at least 4 room photos in order: Bed View (0°),
                Bathroom (90°), Balcony/View (180°), Cockpit/Lounge (270°).
              </p>
              <Button
                component="label"
                variant="outlined"
                startIcon={<AddPhotoAlternate />}
                disabled={newRoomImageFiles.length >= 8}
              >
                Upload room photos ({newRoomImageFiles.length}/4 minimum)
                <input
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleRoomImageChange}
                />
              </Button>
              {newRoomImageFiles.map((file, index) => (
                <div key={`${file.name}-${file.lastModified}-${index}`}>
                  {index + 1}. {file.name}
                  <IconButton
                    size="small"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      setNewRoomImageFiles((current) =>
                        current.filter((_, fileIndex) => fileIndex !== index)
                      )
                    }
                  >
                    <Close fontSize="small" />
                  </IconButton>
                </div>
              ))}
            </div>

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              className="submit-btn"
            >
              Add to Active Inventory
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedRevenueVendor)}
        onClose={() => setSelectedRevenueVendor(null)}
        fullWidth
        maxWidth="md"
        aria-labelledby="vendor-revenue-title"
      >
        <DialogTitle id="vendor-revenue-title">
          Hotelier details · {selectedRevenueVendor?.user_name}
        </DialogTitle>
        <DialogContent>
          {vendorDetailsLoading && <p>Loading hotelier details…</p>}
          {vendorDetailsError && <p role="alert">{vendorDetailsError}</p>}
          {vendorDetails && (
            <div className="vendor-detail-sections">
              <div className="vendor-detail-grid">
                <section className="vendor-detail-section">
                  <h4>Hotelier profile</h4>
                  <p><strong>Name:</strong> {vendorDetails.user_name}</p>
                  <p><strong>User ID:</strong> {vendorDetails.user_id}</p>
                  <p><strong>Email:</strong> {vendorDetails.email || "Not provided"}</p>
                  <p><strong>Phone:</strong> {vendorDetails.phone || "Not provided"}</p>
                  <p><strong>Applied:</strong> {formatDisplayDateTime(vendorDetails.created_at)}</p>
                </section>
                <section className="vendor-detail-section">
                  <h4>Business and verification</h4>
                  <p><strong>Business:</strong> {vendorDetails.business_name}</p>
                  <p><strong>Status:</strong> {vendorDetails.status}</p>
                  <p><strong>Commission:</strong> {vendorDetails.commission_rate}%</p>
                  <p><strong>GST:</strong> {vendorDetails.gst_number || "Not provided"}</p>
                  <p><strong>PAN:</strong> {vendorDetails.pan_number || "Not provided"}</p>
                  {vendorDetails.rejection_reason && (
                    <p><strong>Rejection reason:</strong> {vendorDetails.rejection_reason}</p>
                  )}
                  {vendorDetails.approved_at && (
                    <p><strong>Approved:</strong> {formatDisplayDateTime(vendorDetails.approved_at)}</p>
                  )}
                </section>
              </div>

              <section className="vendor-detail-section">
                <h4>Bank and payout</h4>
                {vendorDetails.bank_account ? (
                  <>
                    <p><strong>Account holder:</strong> {vendorDetails.bank_account.account_holder_name || "Not provided"}</p>
                    <p><strong>Account number:</strong> {vendorDetails.bank_account.masked_account_number || "Not provided"}</p>
                    <p><strong>IFSC:</strong> {vendorDetails.bank_account.ifsc_code || "Not provided"}</p>
                    <p><strong>Bank address:</strong> {vendorDetails.bank_account.bank_address || "Not provided"}</p>
                  </>
                ) : (
                  <p>No bank account has been added.</p>
                )}
                <p><strong>Pending payout:</strong> Not available (payout tracking is not configured).</p>
              </section>

              <section className="vendor-detail-section">
                <h4>KYC documents ({vendorDetails.kyc_documents?.length ?? 0})</h4>
                {vendorDetails.kyc_documents?.length ? (
                  <div className="vendor-detail-kyc-list">
                    {vendorDetails.kyc_documents.map((document) => {
                      const frontUrl = document.document_url || document.front_url;
                      const backUrl = document.back_document_url || document.back_url;
                      return (
                        <article className="vendor-detail-kyc-item" key={document.id}>
                          <div>
                            <strong>{document.document_type || document.type || "ID document"}</strong>
                            <small>Status: {document.status}</small>
                            {document.document_number && (
                              <small>Document number: {document.document_number}</small>
                            )}
                            <small>Submitted: {formatDisplayDateTime(document.submitted_at)}</small>
                          </div>
                          <div className="kyc-photo-list">
                            {frontUrl && (
                              <button
                                type="button"
                                className="kyc-photo-thumb"
                                onClick={() => setSelectedKycPreview(document)}
                                aria-label={`View front and back ID photos for ${vendorDetails.user_name}`}
                              >
                                <img src={frontUrl} alt="ID front" />
                                <span>Front</span>
                              </button>
                            )}
                            {backUrl && (
                              <button
                                type="button"
                                className="kyc-photo-thumb"
                                onClick={() => setSelectedKycPreview(document)}
                                aria-label={`View front and back ID photos for ${vendorDetails.user_name}`}
                              >
                                <img src={backUrl} alt="ID back" />
                                <span>Back</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p>No KYC documents submitted.</p>
                )}
              </section>

              <section className="vendor-detail-section">
                <h4>Properties and rooms ({vendorDetails.properties.length})</h4>
                {vendorDetails.properties.length ? (
                  <div className="vendor-detail-properties">
                    {vendorDetails.properties.map((property) => (
                      <article className="vendor-detail-property" key={property.id}>
                        <div>
                          <strong>{property.name}</strong>
                          <small>{[property.city, property.address].filter(Boolean).join(" · ")}</small>
                          <small>Status: {property.status} · {property.listed_rooms} rooms across {property.room_types_count} listings</small>
                          <small>Contact: {property.contact_number}{property.email ? ` · ${property.email}` : ""}</small>
                        </div>
                        {property.rooms.length ? (
                          <ul>
                            {property.rooms.map((room) => (
                              <li key={room.id}>
                                {room.name} · Room {room.room_number} · {room.room_type} · {room.bed_type} bed · Capacity {room.capacity} · {room.total_rooms} units · {formatRevenueCurrency(room.price_per_night)}/night · {room.status}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <small>No rooms listed.</small>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p>No properties listed.</p>
                )}
              </section>
            </div>
          )}

          <TextField
            type="month"
            label="Monthly activity"
            value={revenueMonth}
            onChange={(event) => {
              if (event.target.value) setRevenueMonth(event.target.value);
            }}
            InputLabelProps={{ shrink: true }}
            fullWidth
            sx={{ mt: 1, mb: 2 }}
          />
          <p>
            Revenue includes captured booking payments; refunded payments are excluded.
          </p>
          {vendorRevenueLoading && <p>Loading revenue…</p>}
          {vendorRevenueError && <p role="alert">{vendorRevenueError}</p>}
          {vendorRevenue && !vendorRevenueLoading && (
            <div className="vendor-revenue-summary">
              <section className="vendor-monthly-revenue">
                <span>All-time revenue</span>
                <strong>{formatRevenueCurrency(vendorRevenue.total_revenue)}</strong>
                <small>{vendorRevenue.total_paid_bookings} paid bookings total</small>
              </section>
              <section className="vendor-monthly-revenue">
                <span>{formatRevenueMonth(revenueMonth)} revenue</span>
                <strong>{formatRevenueCurrency(vendorRevenue.monthly_revenue)}</strong>
                <small>
                  {vendorRevenue.monthly_paid_bookings} paid bookings this month
                </small>
              </section>
            </div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedRevenueVendor(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(rejectionTarget)}
        onClose={() => {
          if (!rejectionSubmitting) setRejectionTarget(null);
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="rejection-reason-title"
      >
        <DialogTitle id="rejection-reason-title">
          Reject {rejectionTarget?.kind === "kyc" ? "ID verification" : "vendor application"}
        </DialogTitle>
        <DialogContent>
          <p>
            Add the reason for rejecting {rejectionTarget?.name}. The vendor
            will be able to see it in their portal.
          </p>
          <TextField
            autoFocus
            required
            fullWidth
            multiline
            minRows={3}
            maxRows={6}
            label="Rejection reason"
            value={rejectionReason}
            onChange={(event) => {
              setRejectionReason(event.target.value);
              setRejectionError("");
            }}
            inputProps={{ maxLength: 1000 }}
            error={Boolean(rejectionError)}
            helperText={rejectionError || "Required (3-1000 characters)."}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setRejectionTarget(null)}
            disabled={rejectionSubmitting}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void handleConfirmRejection()}
            disabled={rejectionSubmitting || rejectionReason.trim().length < 3}
          >
            {rejectionSubmitting ? "Submitting..." : "Confirm rejection"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
