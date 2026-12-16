
import { useState, useEffect, useRef } from "react";
import type React from "react";

import {
  Button,
  TextField,
  MenuItem,
  Chip,
  IconButton,
  Switch,
  Dialog,
  DialogContent,
} from "@mui/material";

import {
  Hotel,
  CurrencyRupee,
  CalendarMonth,
  Add,
  CheckCircle,
  AccountBalance,
  ArrowBack,
  KingBedOutlined,
  BathtubOutlined,
  Close,
  Star,
  MeetingRoomOutlined,
} from "@mui/icons-material";

import { motion, AnimatePresence } from "motion/react";

import type {
  Booking,
  Room,
  Vendor,
  VendorRevenueStats,
} from "../../types";

import { vendorApi } from "../../api/vendorApi";
import { hotelApi, type HotelRecord } from "../../api/hotelApi";
import { cityApi } from "../../api/cityApi";
import { locationApi } from "../../api/locationApi";
import PropertyCreatePreview from "../PropertyCreatePreview";

import VendorApplicationDialog from "./VendorApplicationDialog";
import "./VendorPortal.scss";

interface VendorPortalProps {
  vendor: Vendor;
  onAddCar: (room: Room) => void;
  onToggleCarStatus: (roomId: string) => void;
  onBackToCustomer: () => void;
  onVendorOnboarded: () => void;
  notify: (msg: string) => void;
}

const PRESET_ROOM_IMAGES = [
  {
    label: "Executive Suite (King)",
    url: "https://images.pexels.com/photos/14025024/pexels-photo-14025024.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  },
  {
    label: "Deluxe Balcony (Queen)",
    url: "https://images.pexels.com/photos/8135527/pexels-photo-8135527.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  },
  {
    label: "Heritage Room",
    url: "https://images.pexels.com/photos/6466236/pexels-photo-6466236.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  },
  {
    label: "Budget AC",
    url: "https://images.pexels.com/photos/2736388/pexels-photo-2736388.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  },
  {
    label: "Presidential Luxury",
    url: "https://images.pexels.com/photos/37910480/pexels-photo-37910480.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  },
  {
    label: "Family Suite",
    url: "https://images.pexels.com/photos/40624644/pexels-photo-40624644.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  },
];

const formatINR = (value: unknown): string => {
  const amount = Number(value ?? 0);

  return (
    Number.isFinite(amount) ? amount : 0
  ).toLocaleString("en-IN");
};

const safeDate = (value: unknown): string => {
  if (!value) return "-";

  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-IN");
};

export default function VendorPortal({
  vendor,
  onAddCar: onAddRoom,
  onToggleCarStatus: onToggleRoomStatus,
  onBackToCustomer,
  onVendorOnboarded,
  notify,
}: VendorPortalProps) {
  type VendorApplication = {
    id?: number;
    business_name?: string;
    status?: string;
    rejection_reason?: string;
  };

  type VendorDocument = {
    id: string | number;
    type?: string;
    doc_number?: string;
    status: string;
    front_url?: string;
    rejection_reason?: string;
  };

  const [activeTab, setActiveTab] = useState<
    "hotels" | "cars" | "bookings" | "payouts"
  >("cars");

  const [addRoomOpen, setAddRoomOpen] = useState(false);

  const [liveRevenue, setLiveRevenue] =
    useState<VendorRevenueStats | null>(null);

  const [application, setApplication] =
    useState<VendorApplication | null>(null);

  const [documents, setDocuments] =
    useState<VendorDocument[]>([]);

  const [verificationLoading, setVerificationLoading] =
    useState(true);

  const [verificationBusy, setVerificationBusy] =
    useState(false);

  const [verificationError, setVerificationError] =
    useState("");

  const [applicationDialogOpen, setApplicationDialogOpen] =
    useState(false);

  const [vendorDataRevision, setVendorDataRevision] = useState(0);

  const onboardingRequestRef = useRef<Promise<Vendor> | null>(null);

  const [portalVendor, setPortalVendor] = useState(vendor);

  const [profileVendorId, setProfileVendorId] =
    useState<number | null>(null);

  const [portalRooms, setPortalRooms] =
    useState<Room[]>([]);

  const [portalBookings, setPortalBookings] =
    useState<Booking[]>([]);
  const [checkInSubmittingId, setCheckInSubmittingId] =
    useState<string | null>(null);

  const [properties, setProperties] =
    useState<HotelRecord[]>([]);

  const [cities, setCities] = useState<
    Array<{ id?: string | number; name: string }>
  >([]);

  const [createHotelOpen, setCreateHotelOpen] =
    useState(false);

  const [propertyName, setPropertyName] = useState("");
  const [propertyAddress, setPropertyAddress] = useState("");
  const [propertyDescription, setPropertyDescription] = useState("");
  const [propertyContactMobile, setPropertyContactMobile] = useState("");
  const [propertyContactEmail, setPropertyContactEmail] = useState("");
  const [propertyCityId, setPropertyCityId] = useState("");
  const [propertyLocationId, setPropertyLocationId] = useState("");

  const [propertyLocations, setPropertyLocations] = useState<
    Array<{ id?: string | number; name: string }>
  >([]);

  const [propertyType, setPropertyType] = useState("hotel");
  const [propertyImageFiles, setPropertyImageFiles] = useState<File[]>([]);
  const [roomImageFiles, setRoomImageFiles] = useState<File[]>([]);
  const [selectedHotelId, setSelectedHotelId] = useState("");

  // =====================================
  // VENDOR APPLICATION AND PROFILE
  // =====================================

  useEffect(() => {
    let active = true;

    const loadVendorData = async () => {
      try {
        const result = await vendorApi.getApplication();

        if (!active) return;

        let currentApplication =
          result as unknown as VendorApplication | null;

        if (!currentApplication) {
          onboardingRequestRef.current ??= vendorApi.onboard({
            business_name: vendor.name.trim() || undefined,
          });
          try {
            currentApplication = (await onboardingRequestRef.current) as unknown as VendorApplication;
            onVendorOnboarded();
          } finally {
            onboardingRequestRef.current = null;
          }
        }

        setApplication(currentApplication);

        const currentDocuments =
          (await vendorApi.getKYC()) as unknown as VendorDocument[];

        if (!active) return;

        setDocuments(
          Array.isArray(currentDocuments) ? currentDocuments : []
        );

        const latestKycStatus = currentDocuments[0]?.status?.toLowerCase();
        if (
          currentApplication?.status?.toLowerCase() === "pending" &&
          (!latestKycStatus || latestKycStatus === "rejected")
        ) {
          setApplicationDialogOpen(true);
        }

        if (
          currentApplication?.status?.toLowerCase() !== "approved"
        ) {
          return;
        }

        const [
          profile,
          hotels,
          backendBookings,
          revenue,
          cityList,
        ] = await Promise.all([
          vendorApi.getProfile(),
          vendorApi.getVendorHotels(),
          vendorApi.getVendorBookings(),
          vendorApi.getRevenue(),
          cityApi.getCities().catch(() => []),
        ]);

        if (!active) return;

        const profileData =
          profile as unknown as Record<string, unknown>;

        const currentVendorId = Number(profileData.id);

        if (
          Number.isFinite(currentVendorId) &&
          currentVendorId > 0
        ) {
          setProfileVendorId(currentVendorId);
        }

        const safeRevenue = {
          ...revenue,
          total_earnings: Number(revenue?.total_earnings ?? 0),
          pending_payout: Number(revenue?.pending_payout ?? 0),
          active_rooms: Number(revenue?.active_rooms ?? 0),
        };

        setPortalVendor((previous) => ({
          ...previous,
          id: String(profileData.id || previous.id),
          hotelName: String(
            profileData.business_name || previous.hotelName || ""
          ),
          totalEarnings: safeRevenue.total_earnings,
          pendingPayout: safeRevenue.pending_payout,
          roomsCount: safeRevenue.active_rooms,
          kycStatus: "Verified",
        }));

        setLiveRevenue(safeRevenue);

        const hotelList = Array.isArray(hotels)
          ? (hotels as HotelRecord[])
          : [];

        setProperties(hotelList);
        setCities(
          Array.isArray(cityList) ? cityList : []
        );

        if (hotelList.length > 0) {
          setSelectedHotelId(String(hotelList[0].id));
        }

        // =====================================
        // NORMALIZE HOTEL ROOMS
        // =====================================

        const hotelRooms = hotelList.flatMap((hotel) => {
          const nestedRooms = Array.isArray(hotel.rooms)
            ? (hotel.rooms as Record<string, unknown>[])
            : [];

          return nestedRooms.map((room) => ({
            id: String(room.id),
            name: String(
              room.name || room.room_name || "Hotel room"
            ),
            hotelName: String(hotel.name || ""),
            category: String(room.room_type || "Room"),
            bedType: String(room.bed_type || ""),
            occupancy: Number(room.capacity || 1),
            total_rooms: Number(room.total_rooms || 1),
            priceNight: Number(room.price_per_night || 0),
            rating: 0,
            image:
              Array.isArray(room.room_images) &&
              room.room_images.length
                ? String(
                    (
                      room.room_images[0] as Record<
                        string,
                        unknown
                      >
                    ).url || ""
                  )
                : "",
            locality: String(hotel.address || ""),
            status: String(room.status || "available"),
            priceHr: 0,
            hostId: String(profileData.id || ""),
            amenities: Array.isArray(room.amenities)
              ? (room.amenities as string[])
              : uploadedImages,
          }));
        });

        setPortalRooms(hotelRooms as Room[]);

        // =====================================
        // NORMALIZE HOTEL BOOKINGS
        // =====================================

        const bookingList = Array.isArray(backendBookings)
          ? (backendBookings as unknown as Record<string, unknown>[])
          : [];

        const normalizedBookings = bookingList.map((booking) => {
          const roomDetails = booking.room_details as
            | Record<string, unknown>
            | undefined;

          const guest = booking.user_details as
            | Record<string, unknown>
            | undefined;

          const statusValue = String(
            booking.status || "pending"
          );

          const displayStatus = statusValue
            .split("_")
            .map(
              (part) =>
                part.charAt(0).toUpperCase() + part.slice(1)
            )
            .join(" ");

          return {
            id: String(booking.booking_number || booking.id),
            roomId: String(booking.room_id || ""),
            room_id: booking.room_id as string | number,
            roomName: String(
              roomDetails?.room_name || "Hotel room"
            ),
            carName: String(
              roomDetails?.room_name || "Hotel room"
            ),
            roomImage: "",
            carImage: "",
            city: "Delhi",
            pickup: String(booking.check_in || ""),
            dropoff: String(booking.check_out || ""),
            checkIn: String(booking.check_in || ""),
            checkOut: String(booking.check_out || ""),
            nights: Number(booking.total_nights || 1),
            durationHours: 0,
            guestName: String(guest?.name || "Guest"),
            guestPhone: String(guest?.mobile || ""),
            baseFare: Number(booking.base_amount || 0),
            discount: Number(booking.discount_amount || 0),
            total: Number(booking.total_amount || 0),
            status: displayStatus,
            paymentId: "",
            paymentMethod: "",
            createdAt: String(booking.created_at || ""),
            checkInVerificationStatus: String(
              booking.check_in_verification_status || "not_requested"
            ),
          } as Booking;
        });

        setPortalBookings(normalizedBookings);
      } catch (error) {
        if (active) {
          setVerificationError(
            error instanceof Error
              ? error.message
              : "Unable to load vendor data."
          );
        }
      } finally {
        if (active) {
          setVerificationLoading(false);
        }
      }
    };

    void loadVendorData();

    return () => {
      active = false;
    };
  }, [vendorDataRevision, onVendorOnboarded]);

  // =====================================
  // CREATE HOTEL PROPERTY
  // =====================================

  const handleCreateHotel = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    setVerificationError("");

    if (!propertyName.trim() || !propertyAddress.trim()) {
      setVerificationError(
        "Please enter the property name and address."
      );
      return;
    }

    if (propertyImageFiles.length < 4) {
      setVerificationError("Upload at least 4 hotel photos before submitting.");
      return;
    }

    if (!propertyCityId) {
      setVerificationError("Please select a city.");
      return;
    }

    if (!propertyLocationId) {
      setVerificationError("Please select a locality.");
      return;
    }

    const vendorId =
      profileVendorId ??
      Number(
        (
          portalVendor as unknown as {
            id?: string | number;
          }
        ).id
      );

    if (!Number.isFinite(vendorId) || vendorId <= 0) {
      setVerificationError(
        "Vendor profile ID not found. Please reload your profile."
      );
      return;
    }

    setVerificationBusy(true);

    try {
      const created = await hotelApi.createHotelWithImages({
        name: propertyName.trim(),
        hotel_type: propertyType as
          | "hotel"
          | "resort"
          | "guest_house"
          | "hostel"
          | "villa"
          | "apartment",
        vendor_id: vendorId,
        city_id: Number(propertyCityId),
        location_id: Number(propertyLocationId),
        address: propertyAddress.trim(),
        description: propertyDescription.trim() || undefined,
        contact_mobile: propertyContactMobile.trim() || undefined,
        contact_email: propertyContactEmail.trim() || undefined,
        images: [],
      }, propertyImageFiles);

      setProperties((current) => [created, ...current]);

      setSelectedHotelId(String(created.id));

      setPropertyName("");
      setPropertyAddress("");
      setPropertyDescription("");
      setPropertyContactMobile("");
      setPropertyContactEmail("");
      setPropertyCityId("");
      setPropertyLocationId("");
      setPropertyLocations([]);
      setPropertyType("hotel");
      setPropertyImageFiles([]);
      setCreateHotelOpen(false);

      notify("Hotel property submitted successfully. Check its approval status with Admin.");
    } catch (error) {
      setVerificationError(
        error instanceof Error
          ? error.message
          : "Could not create hotel property."
      );
    } finally {
      setVerificationBusy(false);
    }
  };

  const handlePropertyImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (propertyImageFiles.length + files.length > 8) {
      setVerificationError("Upload up to 8 hotel photos.");
      return;
    }

    const invalidFile = files.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
    );

    if (invalidFile) {
      setVerificationError(
        "Choose JPG, PNG, or WEBP photos up to 5 MB each."
      );
      return;
    }

    setRoomFormError("");
    setPropertyImageFiles((current) => [...current, ...files]);
  };

  const handleRoomImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (roomImageFiles.length + files.length > 8) {
      setRoomFormError("Upload up to 8 room photos.");
      return;
    }

    const invalidFile = files.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
    );

    if (invalidFile) {
      setVerificationError(
        "Choose JPG, PNG, or WEBP photos up to 5 MB each."
      );
      return;
    }

    setVerificationError("");
    setRoomImageFiles((current) => [...current, ...files]);
  };

  // =====================================
  // CITY AND LOCALITY
  // =====================================

  useEffect(() => {
    if (!propertyCityId) {
      setPropertyLocations([]);
      setPropertyLocationId("");
      return;
    }

    let active = true;

    locationApi
      .getLocationsByCity(propertyCityId)
      .then((items) => {
        if (!active) return;

        setPropertyLocations(items);

        setPropertyLocationId(
          items[0]?.id === undefined
            ? ""
            : String(items[0].id)
        );
      })
      .catch((error: Error) => {
        if (active) {
          setVerificationError(error.message);
        }
      });

    return () => {
      active = false;
    };
  }, [propertyCityId]);

  // =====================================
  // ADD ROOM FORM STATE
  // =====================================

  const [roomName, setRoomName] = useState("");
  const [hotelName, setHotelName] = useState(
    vendor.hotelName || ""
  );
  const [category, setCategory] = useState("Deluxe AC");
  const [bedType, setBedType] = useState("King Bed");
  const [occupancy, setOccupancy] = useState(2);
  const [roomCount, setRoomCount] = useState(1);
  const [priceNight, setPriceNight] = useState(1999);
  const [roomNumber, setRoomNumber] = useState("Room 204");
  const [locality, setLocality] = useState(vendor.city || "");

  const [selectedImage, setSelectedImage] = useState(
    PRESET_ROOM_IMAGES[0].url
  );

  const vendorRooms = portalRooms;
  const vendorBookings = portalBookings;
  const handleRequestCheckIn = async (bookingId: string) => {
    setCheckInSubmittingId(bookingId);
    try {
      await vendorApi.requestCheckIn(bookingId);
      setPortalBookings((current) =>
        current.map((booking) =>
          booking.id === bookingId
            ? { ...booking, checkInVerificationStatus: "pending_admin" }
            : booking
        )
      );
      notify("Check-in sent to Admin for verification.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not submit check-in for verification."
      );
    } finally {
      setCheckInSubmittingId(null);
    }
  };
  const totalListedRoomUnits = vendorRooms.reduce(
    (total, room) => total + (room.total_rooms ?? 1),
    0,
  );

  const [roomSubmitting, setRoomSubmitting] = useState(false);
  const [roomFormError, setRoomFormError] = useState("");

  // =====================================
  // CREATE HOTEL ROOM
  // =====================================

  const handleCreateRoom = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    if (!roomName.trim()) {
      notify("Please enter the room category/name.");
      return;
    }

    if (roomImageFiles.length < 4) {
      setRoomFormError("Upload at least 4 room photos before submitting.");
      return;
    }

    const hotelId = Number(selectedHotelId);

    if (!Number.isInteger(hotelId) || hotelId <= 0) {
      notify("Please select a valid hotel property first.");
      return;
    }

    if (
      !Number.isFinite(Number(priceNight)) ||
      Number(priceNight) <= 0
    ) {
      notify("Please enter a valid price per night.");
      return;
    }

    if (!Number.isInteger(roomCount) || roomCount < 1) {
      notify("Please enter a valid number of rooms.");
      return;
    }

    setRoomSubmitting(true);
    setRoomFormError("");

    try {
      const uploadedImages = await Promise.all(
        roomImageFiles.map((file) => hotelApi.uploadImage(file, hotelId))
      );

      const createdRoom = await hotelApi.createRoom({
        hotel_id: hotelId,
        name: roomName.trim(),
        roomNumber: roomNumber.trim(),
        category,
        bedType,
        occupancy: Number(occupancy),
        total_rooms: roomCount,
        priceNight: Number(priceNight),
        images: uploadedImages,
        amenities: [
          "Air Conditioning",
          "Free Wi-Fi",
          "Geyser 24h",
          "LED TV",
          "Room Service",
        ],
      });

      const selectedProperty = properties.find(
        (property) =>
          String(property.id) === String(selectedHotelId)
      );

      const roomWithDisplayData: Room = {
        ...createdRoom,
        hotel_id: hotelId,
        hotelName:
          selectedProperty?.name ||
          hotelName.trim() ||
          "Hotel",
        locality:
          selectedProperty?.area ||
          selectedProperty?.address ||
          locality,
        city: selectedProperty?.city || vendor.city,
        image: createdRoom.image || selectedImage,
        status: createdRoom.status || "Available",
      };

      setPortalRooms((current) => [
        roomWithDisplayData,
        ...current,
      ]);

      onAddRoom(roomWithDisplayData);

      setAddRoomOpen(false);
      setRoomName("");
      setRoomNumber("");
      setRoomCount(1);
      setRoomImageFiles([]);

      notify(
        `${roomWithDisplayData.name} saved successfully.`
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not create room.";

      setRoomFormError(message);
      notify(message);
    } finally {
      setRoomSubmitting(false);
    }
  };

  // =====================================
  // UPDATE ROOM STATUS
  // =====================================

  const handleToggleRoomStatus = async (room: Room) => {
    if (!room.id) return;

    const currentStatus = String(room.status || "available").toLowerCase();
    const nextStatus =
      currentStatus === "maintenance" || currentStatus === "cleaning"
        ? "available"
        : "maintenance";

    try {
      const updatedRoom = await hotelApi.updateRoomStatus(
        room.id,
        nextStatus
      );

      setPortalRooms((current) =>
        current.map((item) =>
          String(item.id) === String(room.id)
            ? {
                ...item,
                ...updatedRoom,
                status: updatedRoom.status || nextStatus,
              }
            : item
        )
      );

      onToggleRoomStatus(String(room.id));

      notify(
        `${room.name} status changed to ${nextStatus}.`
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not update room availability."
      );
    }
  };

  // =====================================
  // VENDOR VERIFICATION
  // =====================================

  const latestDocument = documents[0];

  const applicationStatus =
    application?.status?.toLowerCase();

  const documentStatus =
    latestDocument?.status?.toLowerCase();

  if (verificationLoading) {
    return (
      <main className="vendor-portal container">
        <p>Loading vendor application...</p>
      </main>
    );
  }

  if (applicationStatus !== "approved") {
    return (
      <main
        className="vendor-portal container"
        style={{
          maxWidth: 760,
          paddingTop: 64,
          paddingBottom: 64,
        }}
      >
        <section className="vendor-pane">

          <div className="pane-head">
            <div>
              <h2>Hotelier verification</h2>

              <p>
                Submit one government-issued ID proof. Admin approval
                will enable your vendor account.
              </p>
            </div>

            <Button
              onClick={onBackToCustomer}
              startIcon={<ArrowBack />}
            >
              Back to stays
            </Button>
          </div>

          {verificationError && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              {verificationError}
            </p>
          )}

          {applicationStatus && (
            <Chip
              label={`Application: ${applicationStatus}`}
              color={
                applicationStatus === "rejected"
                  ? "error"
                  : "warning"
              }
              sx={{ mb: 2 }}
            />
          )}

          {applicationStatus === "rejected" && application?.rejection_reason && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              Rejection reason: {application.rejection_reason}
            </p>
          )}

          {documentStatus === "rejected" && latestDocument.rejection_reason && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              ID proof rejection reason: {latestDocument.rejection_reason}
            </p>
          )}

          {documentStatus === "pending" && (
            <p>
              Your ID proof is under review. Return here
              after the admin review to check your application.
            </p>
          )}

          {documentStatus === "approved" &&
            applicationStatus !== "approved" && (
              <p>Your ID proof is approved. Vendor access is being enabled.</p>
            )}

          {!application && (
            <Button
              variant="outlined"
              onClick={() => {
                setVerificationError("");
                setVerificationLoading(true);
                setVendorDataRevision((revision) => revision + 1);
              }}
            >
              Retry vendor setup
            </Button>
          )}

          {application &&
            (!latestDocument || documentStatus === "rejected") && (
            <Button
              variant="contained"
              onClick={() => setApplicationDialogOpen(true)}
            >
              Submit one ID proof
            </Button>
          )}

        </section>

        <VendorApplicationDialog
          open={applicationDialogOpen}
          currentUser={
            vendor?.id != null
              ? { id: vendor.id }
              : null
          }
          accountHolderName={vendor?.name ?? ""}
          onClose={() => setApplicationDialogOpen(false)}
          onOpenPortal={() => {
            setApplicationDialogOpen(false);

            void Promise.all([
              vendorApi.getApplication(),
              vendorApi.getKYC(),
            ])
              .then(([latestApplication, latestDocuments]) => {
                setApplication(
                  latestApplication as unknown as
                    | VendorApplication
                    | null
                );

                setDocuments(
                  Array.isArray(latestDocuments)
                    ? (latestDocuments as unknown as VendorDocument[])
                    : []
                );
                setVerificationLoading(true);
                setVendorDataRevision((revision) => revision + 1);
              })
              .catch((error: unknown) => {
                setVerificationError(
                  error instanceof Error
                    ? error.message
                    : "Unable to refresh vendor status."
                );
              });
          }}
          notify={notify}
        />

      </main>
    );
  }

  // =====================================
  // SAFE VENDOR DISPLAY VALUES
  // =====================================

  const vendorInitials = String(
    portalVendor.name || "Vendor"
  )
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const totalEarnings =
    liveRevenue?.total_earnings ??
    portalVendor.totalEarnings ??
    0;

  const pendingPayout =
    liveRevenue?.pending_payout ??
    portalVendor.pendingPayout ??
    0;

  // =====================================
  // MAIN VENDOR PORTAL JSX
  // =====================================

  return (
    <div className="vendor-portal">

      {/* HEADER */}

      <header className="vendor-header">
        <div className="container vendor-header__inner">

          <div className="vendor-header__left">

            <button
              className="back-link"
              onClick={onBackToCustomer}
            >
              <ArrowBack fontSize="small" />
              Back to Guest Storefront
            </button>

            <div className="host-profile">

              <div className="host-avatar">
                {vendorInitials}
                <span className="online-dot" />
              </div>

              <div className="host-details">

                <div className="host-name-row">
                  <h2>{portalVendor.name || "Vendor"}</h2>

                  <span className="kyc-badge">
                    <CheckCircle fontSize="inherit" />
                    Verified Hotelier
                  </span>
                </div>

                <div className="host-meta">
                  <span>
                    {portalVendor.hotelName || "Hotel property"}
                  </span>
                  <span>{portalVendor.city || ""}</span>

                  <span className="rating-pill">
                    <Star />
                    {portalVendor.rating ?? 0}
                  </span>
                </div>

              </div>
            </div>
          </div>

          <div className="vendor-header__actions">

            <Button
              variant="outlined"
              startIcon={<Add />}
              onClick={() => setCreateHotelOpen(true)}
            >
              Add Hotel
            </Button>

            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() =>
                properties.length
                  ? setAddRoomOpen(true)
                  : setCreateHotelOpen(true)
              }
              className="list-room-btn"
            >
              Add Room
            </Button>

          </div>
        </div>
      </header>

      {/* REVENUE METRICS */}

      <section className="vendor-stats-strip">
        <div className="container">

          <div className="stats-grid">

            <div className="stat-card">
              <div className="stat-card__head">
                <span>Total Hotel Revenue</span>
                <span className="stat-icon">
                  <CurrencyRupee />
                </span>
              </div>

              <strong>₹{formatINR(totalEarnings)}</strong>

              <small>Hotel earnings</small>
            </div>

            <div className="stat-card stat-card--accent">
              <div className="stat-card__head">
                <span>Pending Bank Payout</span>
                <span className="stat-icon">
                  <AccountBalance />
                </span>
              </div>

              <strong>₹{formatINR(pendingPayout)}</strong>

              <small>
                Bank account payout details are managed
                in your application.
              </small>
            </div>

            <div className="stat-card">
              <div className="stat-card__head">
                <span>Active Listed Rooms</span>
                <span className="stat-icon">
                  <Hotel />
                </span>
              </div>

              <strong>{totalListedRoomUnits} Rooms</strong>

              <small>Total rooms listed by you</small>
            </div>

            <div className="stat-card">
              <div className="stat-card__head">
                <span>Guest Check-ins</span>
                <span className="stat-icon">
                  <CalendarMonth />
                </span>
              </div>

              <strong>{vendorBookings.length} Bookings</strong>

              <small>Guest reservations</small>
            </div>

          </div>
        </div>
      </section>

      {/* MAIN VENDOR CONTENT */}

      <main className="vendor-main container">

        <div className="vendor-tabs">

          <button
            className={`vendor-tab ${
              activeTab === "hotels" ? "is-active" : ""
            }`}
            onClick={() => setActiveTab("hotels")}
          >
            <Hotel fontSize="small" />
            My Hotels ({properties.length})
          </button>

          <button
            className={`vendor-tab ${
              activeTab === "cars" ? "is-active" : ""
            }`}
            onClick={() => setActiveTab("cars")}
          >
            <Hotel fontSize="small" />
            My Rooms &amp; Suites ({totalListedRoomUnits})
          </button>

          <button
            className={`vendor-tab ${
              activeTab === "bookings" ? "is-active" : ""
            }`}
            onClick={() => setActiveTab("bookings")}
          >
            <CalendarMonth fontSize="small" />
            Guest Check-Ins ({vendorBookings.length})
          </button>

          <button
            className={`vendor-tab ${
              activeTab === "payouts" ? "is-active" : ""
            }`}
            onClick={() => setActiveTab("payouts")}
          >
            <AccountBalance fontSize="small" />
            Bank &amp; Payouts
          </button>

        </div>

        {/* ROOMS TAB */}

        {activeTab === "hotels" && (
          <div className="vendor-pane">
            <div className="pane-head">
              <div>
                <h3>My Hotel Listings</h3>
                <p>View your properties and the rooms listed under each hotel.</p>
              </div>
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={() => setCreateHotelOpen(true)}
              >
                Add Hotel
              </Button>
            </div>

            {properties.length > 0 ? (
              <div className="vendor-property-grid">
                {properties.map((property) => {
                  const propertyRooms = Array.isArray(property.rooms)
                    ? property.rooms as Array<Record<string, unknown>>
                    : [];
                  const propertyImage = Array.isArray(property.images)
                    ? property.images[0]
                    : undefined;
                  const isActive = property.is_active !== false;

                  return (
                    <article className="vendor-property-card" key={property.id}>
                      {propertyImage ? (
                        <img
                          className="vendor-property-card__image"
                          src={propertyImage}
                          alt={property.name}
                        />
                      ) : (
                        <div className="vendor-property-card__placeholder">
                          <Hotel />
                        </div>
                      )}
                      <div className="vendor-property-card__body">
                        <div className="vendor-property-card__heading">
                          <div>
                            <h4>{property.name}</h4>
                            <span>Hotel ID: {property.id}</span>
                          </div>
                          <Chip
                            label={isActive ? "Active" : "Inactive"}
                            color={isActive ? "success" : "default"}
                            size="small"
                          />
                        </div>
                        <p className="vendor-property-card__address">
                          {property.address || property.area || "Address unavailable"}
                        </p>
                        <div className="vendor-property-card__footer">
                          <span>{propertyRooms.length} room listings</span>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Add />}
                            onClick={() => {
                              setSelectedHotelId(String(property.id));
                              setAddRoomOpen(true);
                            }}
                          >
                            List a room
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-cell">
                <Hotel />
                <h3>No hotels listed yet</h3>
                <p>Add your hotel property first, then list rooms under it.</p>
                <Button variant="contained" startIcon={<Add />} onClick={() => setCreateHotelOpen(true)}>
                  Add your first hotel
                </Button>
              </div>
            )}
          </div>
        )}

        {activeTab === "cars" && (
          <div className="vendor-pane">

            <div className="pane-head">
              <div>
                <h3>Listed Rooms on RoomsInDelhi.com</h3>
                <p>
                  Manage room rates, toggle availability
                  and view guest occupancy.
                </p>
              </div>

              <Button
                variant="outlined"
                startIcon={<Add />}
                onClick={() =>
                  properties.length
                    ? setAddRoomOpen(true)
                    : setCreateHotelOpen(true)
                }
              >
                Add New Room
              </Button>

            </div>

            <div className="vendor-cars-grid">

              <AnimatePresence>
                {vendorRooms.map((room, index) => {
                  const normalizedRoomStatus = String(
                    room.status || "available"
                  ).toLowerCase();
                  const isUnavailable =
                    normalizedRoomStatus === "maintenance" ||
                    normalizedRoomStatus === "cleaning" ||
                    normalizedRoomStatus === "blocked";

                  const nightlyPrice =
                    Number(room.priceNight) ||
                    Number(room.priceHr) * 10;

                  return (
                    <motion.div
                      key={room.id || index}
                      className="vendor-car-card"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ delay: index * 0.05 }}
                    >

                      <div className="vendor-car-card__media">
                        <img
                          src={
                            room.image ||
                            PRESET_ROOM_IMAGES[0].url
                          }
                          alt={room.name || "Hotel room"}
                        />

                        <Chip
                          label={
                            isUnavailable
                              ? normalizedRoomStatus.charAt(0).toUpperCase() +
                                normalizedRoomStatus.slice(1)
                              : "Available"
                          }
                          color={
                            isUnavailable
                              ? "warning"
                              : "success"
                          }
                          size="small"
                          className="status-chip"
                        />

                        <span className="plate-badge">
                          {room.roomNumber ||
                            room.plateNumber ||
                            "Room 101"}
                        </span>
                      </div>

                      <div className="vendor-car-card__body">

                        <div className="title-row">
                          <h4>{room.name}</h4>

                          <span className="rate-tag">
                            ₹{formatINR(nightlyPrice)} / night
                          </span>
                        </div>

                        <div className="spec-row">
                          <span>
                            <KingBedOutlined />
                            {room.bedType ||
                              room.transmission ||
                              "King Bed"}
                          </span>

                          <span>
                            <BathtubOutlined />
                            Geyser
                          </span>

                          <span>
                            <MeetingRoomOutlined />
                            {room.category || room.segment || "Room"}
                          </span>
                        </div>

                        <div className="trips-strip">

                          <div>
                            <small>Rooms in this type</small>
                            <strong>{room.total_rooms ?? 1}</strong>
                          </div>

                          <div>
                            <small>Guest Rating</small>
                            <strong>
                              <Star fontSize="inherit" />
                              {room.rating ?? 0}
                            </strong>
                          </div>

                          <div>
                            <small>Est. Monthly</small>
                            <strong>
                              ₹{formatINR(nightlyPrice * 22)}
                            </strong>
                          </div>

                        </div>

                        <div className="card-footer">

                          <div className="availability-switch">
                            <Switch
                              checked={!isUnavailable}
                              onChange={() => {
                                void handleToggleRoomStatus(room);
                              }}
                              size="small"
                              color="success"
                            />

                            <span>
                              {isUnavailable
                                ? "Cleaning / Blocked"
                                : "Accepting Guests"}
                            </span>
                          </div>

                          <Button
                            size="small"
                            onClick={() =>
                              notify(
                                `Housekeeping log opened for ${room.name}`
                              )
                            }
                          >
                            Audit Log
                          </Button>

                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {vendorRooms.length === 0 && (
                <div className="empty-cell">
                  <Hotel />
                  <h3>No hotel rooms listed</h3>
                  <p>
                    Add your first room to start receiving guest reservations.
                  </p>

                </div>
              )}

            </div>
          </div>
        )}

        {/* PART 2 CONTINUES BELOW */}

        {/* BOOKINGS TAB */}

        {activeTab === "bookings" && (
          <div className="vendor-pane">

            <div className="pane-head">
              <div>
                <h3>Guest Check-Ins &amp; Reservations</h3>
                <p>
                  Arrival schedules, guest details and hotelier earnings.
                </p>
              </div>
            </div>

            <div className="vendor-table-wrapper">
              <table className="vendor-table">

                <thead>
                  <tr>
                    <th>Booking ID</th>
                    <th>Room Reserved</th>
                    <th>Primary Guest</th>
                    <th>Stay Dates</th>
                    <th>Hotelier Share (88%)</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {vendorBookings.map((booking) => {
                    const bookingTotal = Number(booking.total ?? 0);

                    const safeTotal = Number.isFinite(bookingTotal)
                      ? bookingTotal
                      : 0;
                    const canRequestCheckIn = ["pending", "confirmed"].includes(
                      String(booking.status).toLowerCase(),
                    );
                    const reviewStatus =
                      booking.checkInVerificationStatus || "not_requested";

                    const hostEarnings = Math.round(
                      safeTotal * 0.88
                    );

                    return (
                      <tr key={booking.id}>

                        <td>
                          <strong>{booking.id}</strong>
                          <small>
                            {safeDate(booking.createdAt)}
                          </small>
                        </td>

                        <td>
                          <div className="table-car-cell">
                            <img
                              src={
                                booking.roomImage ||
                                booking.carImage ||
                                PRESET_ROOM_IMAGES[0].url
                              }
                              alt={
                                booking.roomName ||
                                booking.carName ||
                                "Hotel room"
                              }
                            />

                            <div>
                              <strong>
                                {booking.roomName ||
                                  booking.carName ||
                                  "Hotel room"}
                              </strong>

                              <small>
                                {booking.locality || booking.city || ""}
                              </small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <strong>{booking.guestName || "Guest"}</strong>
                          <small>{booking.guestPhone || "-"}</small>
                        </td>

                        <td>
                          <span>
                            {safeDate(
                              booking.checkIn || booking.pickup
                            )}
                          </span>

                          <small>
                            {Number(booking.nights || 1)} Night(s) Stay
                          </small>
                        </td>

                        <td>
                          <strong className="host-earning-val">
                            ₹{formatINR(hostEarnings)}
                          </strong>

                          <small>
                            Total Tariff ₹{formatINR(safeTotal)}
                          </small>
                        </td>

                        <td>
                          <span
                            className={`status-pill status-${String(
                              booking.status || "pending"
                            )
                              .toLowerCase()
                              .replace(/\s+/g, "-")}`}
                          >
                            {booking.status || "Pending"}
                          </span>
                          {booking.checkInVerificationStatus &&
                            booking.checkInVerificationStatus !== "not_requested" && (
                              <small className="check-in-review-status">
                                {booking.checkInVerificationStatus === "pending_admin"
                                  ? "Awaiting admin verification"
                                  : booking.checkInVerificationStatus === "verified"
                                    ? "Verified by admin"
                                    : "Rejected — resubmit check-in"}
                              </small>
                            )}
                        </td>

                        <td>
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={
                              checkInSubmittingId === booking.id ||
                              reviewStatus === "pending_admin" ||
                              reviewStatus === "verified" ||
                              !canRequestCheckIn
                            }
                            onClick={() => void handleRequestCheckIn(booking.id)}
                          >
                            {checkInSubmittingId === booking.id
                              ? "Submitting..."
                              : reviewStatus === "pending_admin"
                                ? "Awaiting Admin"
                                : reviewStatus === "verified"
                                  ? "Verified"
                                  : reviewStatus === "rejected" && canRequestCheckIn
                                    ? "Resubmit Check-In"
                                    : canRequestCheckIn
                                      ? "Request Check-In"
                                      : "Unavailable"}
                          </Button>
                        </td>

                      </tr>
                    );
                  })}

                  {vendorBookings.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty-cell">
                        No guest reservations yet.
                        Customer bookings on your rooms will show up here.
                      </td>
                    </tr>
                  )}
                </tbody>

              </table>
            </div>
          </div>
        )}

        {/* PAYOUTS TAB */}

        {activeTab === "payouts" && (
          <div className="vendor-pane">

            <div className="pane-head">
              <div>
                <h3>Bank Account &amp; Direct Deposits</h3>
                <p>
                  Manage hotel earnings and bank settlement information.
                </p>
              </div>

              <Button
                variant="outlined"
                onClick={() =>
                  notify(
                    "Bank account change request initiated via OTP"
                  )
                }
              >
                Update Bank Details
              </Button>
            </div>

            <div className="payout-card">

              <div className="payout-bank-info">
                <AccountBalance className="bank-icon" />

                <div>
                  <h4>Bank payout account</h4>
                  <p>
                    Account details are securely stored with
                    your vendor application.
                  </p>
                </div>
              </div>

              <div className="payout-schedule">
                <span className="schedule-badge">
                  Weekly Cycle
                </span>

                <strong>
                  Pending Payout: ₹{formatINR(pendingPayout)}
                </strong>

                <small>
                  Auto-transfer to primary account
                </small>
              </div>

            </div>

            <div className="recent-payouts">
              <h4>Recent Hotel Settlement Transfers</h4>

              <div className="transfer-list">

                <div className="transfer-row">
                  <div>
                    <strong>₹48,200.00</strong>
                    <small>
                      NEFT / HDFC-HOTEL-98102441 - Completed
                    </small>
                  </div>
                  <span>21 Apr 2026</span>
                </div>

                <div className="transfer-row">
                  <div>
                    <strong>₹42,800.00</strong>
                    <small>
                      NEFT / HDFC-HOTEL-84912092 - Completed
                    </small>
                  </div>
                  <span>14 Apr 2026</span>
                </div>

                <div className="transfer-row">
                  <div>
                    <strong>₹52,500.00</strong>
                    <small>
                      NEFT / HDFC-HOTEL-77192014 - Completed
                    </small>
                  </div>
                  <span>07 Apr 2026</span>
                </div>

              </div>
            </div>
          </div>
        )}

      </main>

      {/* =====================================
          ADD NEW ROOM DIALOG
      ===================================== */}

      <Dialog
        open={addRoomOpen}
        onClose={() => setAddRoomOpen(false)}
        maxWidth="lg"
        fullWidth
        className="add-room-modal"
      >
        <IconButton
          className="modal-close"
          onClick={() => setAddRoomOpen(false)}
        >
          <Close fontSize="small" />
        </IconButton>

        <DialogContent>

          <div className="modal-head">
            <span className="modal-mark">
              <Hotel />
            </span>

            <h3>List Room on RoomsInDelhi.com</h3>

            <p>
              Add your hotel room details, pricing and
              facilities to receive guest bookings.
            </p>
          </div>

          <form
            onSubmit={handleCreateRoom}
            className="add-room-form"
          >

            {properties.length > 0 ? (
              <TextField
                select
                label="Hotel property"
                size="small"
                fullWidth
                required
                value={selectedHotelId}
                onChange={(event) =>
                  setSelectedHotelId(event.target.value)
                }
              >
                {properties.map((property) => (
                  <MenuItem
                    key={property.id}
                    value={String(property.id)}
                  >
                    {property.name}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <p>
                Create a hotel property before listing rooms.
              </p>
            )}

            <TextField
              label="Room Category / Name"
              size="small"
              fullWidth
              required
              value={roomName}
              onChange={(event) =>
                setRoomName(event.target.value)
              }
              placeholder="e.g. Executive King Suite with Balcony"
            />

            <div className="form-split">

              <TextField
                label="Hotel / Property Name"
                size="small"
                fullWidth
                required
                value={hotelName}
                onChange={(event) =>
                  setHotelName(event.target.value)
                }
                placeholder="e.g. Hotel Grand CP"
              />

              <TextField
                select
                label="Category"
                size="small"
                fullWidth
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value)
                }
              >
                {[
                  "Deluxe AC",
                  "Executive Suite",
                  "Budget Room",
                  "Presidential King",
                  "Family Suite",
                ].map((item) => (
                  <MenuItem key={item} value={item}>
                    {item}
                  </MenuItem>
                ))}
              </TextField>

            </div>

            <div className="form-split">

              <TextField
                select
                label="Bed Type"
                size="small"
                fullWidth
                value={bedType}
                onChange={(event) =>
                  setBedType(event.target.value)
                }
              >
                {[
                  "King Bed",
                  "Queen Bed",
                  "Twin Beds",
                ].map((item) => (
                  <MenuItem key={item} value={item}>
                    {item}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="Max Occupancy"
                size="small"
                fullWidth
                value={occupancy}
                onChange={(event) =>
                  setOccupancy(Number(event.target.value))
                }
              >
                {[1, 2, 3, 4, 6].map((number) => (
                  <MenuItem key={number} value={number}>
                    {number} Guests
                  </MenuItem>
                ))}
              </TextField>

            </div>

            <div className="form-split">

              <TextField
                label="Price Per Night (₹)"
                type="number"
                size="small"
                fullWidth
                required
                value={priceNight}
                onChange={(event) =>
                  setPriceNight(Number(event.target.value))
                }
              />

              <TextField
                label="Room Number / Identifier"
                size="small"
                fullWidth
                required
                value={roomNumber}
                onChange={(event) =>
                  setRoomNumber(event.target.value.toUpperCase())
                }
                placeholder="e.g. Room 302"
              />

            </div>

            <TextField
              label="Number of Rooms"
              type="number"
              size="small"
              fullWidth
              required
              value={roomCount}
              onChange={(event) =>
                setRoomCount(Number(event.target.value))
              }
              slotProps={{ htmlInput: { min: 1, step: 1 } }}
              helperText="Set how many identical rooms to list. No fixed maximum."
            />

            <TextField
              select
              label="Property locality"
              size="small"
              fullWidth
              value={locality}
              onChange={(event) =>
                setLocality(event.target.value)
              }
            >
              {properties.map((property) => {
                const area =
                  property.area ||
                  property.address ||
                  property.name;

                return (
                  <MenuItem key={property.id} value={area}>
                    {area}
                  </MenuItem>
                );
              })}
            </TextField>

            <div className="photo-picker-section">

              <label className="picker-label">
                Upload at least 4 room photos in this order: Bed View
                (0°), Bathroom (90°), Balcony/View (180°), Cockpit/Lounge
                (270°).
              </label>
              <Button
                component="label"
                variant="outlined"
                disabled={roomSubmitting || roomImageFiles.length >= 8}
              >
                Upload room photos ({roomImageFiles.length}/4 minimum)
                <input
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleRoomImageChange}
                />
              </Button>
              {roomImageFiles.map((file, index) => (
                <div key={`${file.name}-${file.lastModified}-${index}`}>
                  {index + 1}. {file.name}
                  <IconButton
                    size="small"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      setRoomImageFiles((current) =>
                        current.filter((_, fileIndex) => fileIndex !== index)
                      )
                    }
                  >
                    <Close fontSize="small" />
                  </IconButton>
                </div>
              ))}
              {roomFormError && <p role="alert">{roomFormError}</p>}

            </div>

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              className="submit-room-btn"
              disabled={
                !properties.length || roomSubmitting
              }
            >
              {roomSubmitting
                ? "Saving room..."
                : "Publish & Open for Guest Bookings"}
            </Button>

          </form>
        </DialogContent>
      </Dialog>

      {/* =====================================
          ADD HOTEL PROPERTY DIALOG
      ===================================== */}

      <Dialog
        open={createHotelOpen}
        onClose={() => {
          if (!verificationBusy) {
            setCreateHotelOpen(false);
          }
        }}
        maxWidth="sm"
        fullWidth
        className="add-property-dialog"
        slotProps={{
          paper: { className: "add-property-paper" },
        }}
      >

        <IconButton
          className="add-property-close"
          onClick={() => {
            if (!verificationBusy) setCreateHotelOpen(false);
          }}
          disabled={verificationBusy}
          aria-label="Close property dialog"
        >
          <Close />
        </IconButton>

        <DialogContent className="add-property-content">
          <form onSubmit={handleCreateHotel} className="property-create-layout">
            <PropertyCreatePreview
              name={propertyName}
              city={cities.find((city) => String(city.id) === propertyCityId)?.name ?? ""}
              locality={propertyLocations.find((location) => String(location.id) === propertyLocationId)?.name ?? ""}
              images={propertyImageFiles}
              onImageChange={handlePropertyImageChange}
              onRemoveImage={(index) =>
                setPropertyImageFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))
              }
              disabled={verificationBusy}
            />
            <div className="property-create-fields add-property-form">
              <h3>List a new property</h3>
              <p>Add your property details and photos for admin review. Your hotel appears to guests after approval.</p>
              <TextField
                label="Property name"
                value={propertyName}
                onChange={(event) => setPropertyName(event.target.value)}
                required
                fullWidth
                placeholder="Enter your hotel name"
              />
              <TextField
                select
                label="Property type"
                value={propertyType}
                onChange={(event) => setPropertyType(event.target.value)}
                required
                fullWidth
              >
                {[
                  ["hotel", "Hotel"],
                  ["resort", "Resort"],
                  ["guest_house", "Guest House"],
                  ["hostel", "Hostel"],
                  ["villa", "Villa"],
                  ["apartment", "Apartment"],
                ].map(([value, label]) => (
                  <MenuItem key={value} value={value}>{label}</MenuItem>
                ))}
              </TextField>
              <div className="property-create-field-row">
                <TextField
                  select
                  label="City"
                  value={propertyCityId}
                  onChange={(event) => setPropertyCityId(event.target.value)}
                  required
                >
                  {cities.map((city) => (
                    <MenuItem key={city.id} value={String(city.id ?? "")}>{city.name}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Area / locality"
                  value={propertyLocationId}
                  onChange={(event) => setPropertyLocationId(event.target.value)}
                  required
                  disabled={!propertyCityId || !propertyLocations.length}
                >
                  {propertyLocations.map((location) => (
                    <MenuItem key={location.id} value={String(location.id ?? "")}>{location.name}</MenuItem>
                  ))}
                </TextField>
              </div>
              <TextField
                label="Full address"
                value={propertyAddress}
                onChange={(event) => setPropertyAddress(event.target.value)}
                required
                fullWidth
                multiline
                minRows={2}
                placeholder="Enter complete hotel address"
              />
              <TextField
                label="Description"
                value={propertyDescription}
                onChange={(event) => setPropertyDescription(event.target.value)}
                fullWidth
                multiline
                minRows={2}
                placeholder="Describe your property"
              />
              <div className="property-create-field-row">
                <TextField
                  label="Contact mobile"
                  type="tel"
                  value={propertyContactMobile}
                  onChange={(event) => setPropertyContactMobile(event.target.value)}
                />
                <TextField
                  label="Contact email"
                  type="email"
                  value={propertyContactEmail}
                  onChange={(event) => setPropertyContactEmail(event.target.value)}
                />
              </div>
              {verificationError && (
                <p className="property-create-error" role="alert">{verificationError}</p>
              )}
              <Button
                type="submit"
                variant="contained"
                fullWidth
                className="property-submit-btn"
                disabled={
                  verificationBusy ||
                  !profileVendorId ||
                  !propertyName.trim() ||
                  !propertyAddress.trim() ||
                  !propertyCityId ||
                  !propertyLocationId
                }
              >
                {verificationBusy ? "Submitting property..." : "Submit hotel for review"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}