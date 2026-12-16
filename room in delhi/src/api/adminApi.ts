import api from "./axios";
import type { AdminKYCItem, AdminVendorDetails, Booking, User } from "../types";

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? value as Record<string, unknown>
    : {};

const bookingStatusLabels: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "Checked In",
  checked_out: "Checked Out",
  completed: "Completed",
  cancelled: "Cancelled",
};

const toAdminBooking = (record: Record<string, unknown>): Booking => {
  const user = asRecord(record.user);
  const room = asRecord(record.room);
  const hotel = asRecord(record.hotel);
  const checkIn = String(record.check_in ?? "");
  const checkOut = String(record.check_out ?? "");
  const duration = Date.parse(checkOut) - Date.parse(checkIn);
  const nights = Number(
    record.total_nights ?? (Number.isFinite(duration) ? Math.max(1, Math.ceil(duration / 86400000)) : 1),
  );
  const roomImages = Array.isArray(room.room_images) ? room.room_images : [];
  const primaryRoomImage = asRecord(roomImages[0]);
  const status = String(record.status ?? "pending").toLowerCase();
  const roomName = String(room.name ?? room.room_name ?? "Hotel room");
  const roomIdValue = record.room_id;
  const roomId =
    typeof roomIdValue === "string" || typeof roomIdValue === "number"
      ? roomIdValue
      : "";

  return {
    id: String(record.id ?? record.booking_number ?? ""),
    bookingNumber: String(record.booking_number ?? ""),
    roomId: String(roomId),
    room_id: roomId,
    carId: String(roomId),
    carName: roomName,
    roomName,
    hotelName: String(hotel.name ?? ""),
    roomImage: String(primaryRoomImage.url ?? ""),
    carImage: String(primaryRoomImage.url ?? ""),
    locality: String(hotel.address ?? ""),
    city: "",
    checkIn,
    checkOut,
    pickup: checkIn,
    dropoff: checkOut,
    nights,
    durationHours: nights * 24,
    guests: Number(record.adults ?? 1) + Number(record.children ?? 0),
    roomsCount: 1,
    guestName: String(user.name ?? "Guest"),
    guestPhone: String(user.mobile ?? ""),
    guestEmail: String(user.email ?? ""),
    baseFare: Number(record.base_amount ?? 0),
    taxesFee: Number(record.tax_amount ?? 0),
    discount: Number(record.discount_amount ?? 0),
    total: Number(record.total_amount ?? 0),
    status: bookingStatusLabels[status] ?? status,
    checkInVerificationStatus: String(
      record.check_in_verification_status ?? "not_requested",
    ),
    paymentId: "",
    paymentMethod: String(record.payment_status ?? "Pending"),
    createdAt: String(record.created_at ?? ""),
  };
};

export interface AdminUpdateUserRequest {
  name?: string;
  email?: string;
  mobile?: string;
  status?: "active" | "inactive" | "blocked";
  kyc_status?: "pending" | "approved" | "rejected";
}

export interface AdminHotelRequest {
  vendor_id: number;
  name: string;
  description?: string;
  city_id: number;
  location_id: number;
  address: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  contact_email?: string;
  contact_mobile?: string;
  images: string[];
}

export interface AdminRoomRequest {
  hotel_id: number;
  room_name: string;
  room_number: string;
  room_type: string;
  bed_type: string;
  description?: string;
  capacity: number;
  total_rooms: number;
  price_per_night: number;
  amenities?: string[];
  images: string[];
}

/**
 * Admin API Service
 * - GET   /admin/users
 * - GET   /admin/users/{id}
 * - PUT   /admin/users/{id}
 * - GET   /admin/kyc/pending
 * - PATCH /admin/kyc/{id}/approve
 * - PATCH /admin/kyc/{id}/reject
 * - GET   /admin/booking
 */
export const adminApi = {
  /**
   * Get all registered users
   * GET /admin/users
   */
  getUsers: async (): Promise<User[]> => {
    const response = await api.get<User[] | { data: User[] }>("/admin/users");
    if (Array.isArray(response.data)) {
      return response.data;
    }
    if ("data" in response.data && Array.isArray(response.data.data)) {
      return response.data.data;
    }
    return [];
  },

  getAdminHotels: async (): Promise<Record<string, unknown>[]> => {
    const response = await api.get<{ data: Record<string, unknown>[] }>("/admin/hotels");
    return response.data.data;
  },

  approveHotel: async (hotelId: string | number): Promise<void> => {
    await api.patch(`/admin/hotels/${hotelId}/status`, { status: "approved" });
  },

  uploadImage: async (file: File, hotelId: string | number): Promise<string> => {
    const form = new FormData();
    form.append("image", file);
    const response = await api.post<{ data: { url: string } }>("/admin/upload-image", form, {
      params: { hotel_id: hotelId },
    });
    return response.data.data.url;
  },

  createAdminHotel: async (payload: AdminHotelRequest): Promise<Record<string, unknown>> => {
    const response = await api.post<{ data: Record<string, unknown> }>("/admin/hotels", payload);
    return response.data.data;
  },

  createAdminHotelWithImages: async (
    payload: AdminHotelRequest,
    images: File[],
  ): Promise<Record<string, unknown>> => {
    const form = new FormData();
    form.append("hotel_data_json", JSON.stringify({ ...payload, images: [] }));
    images.forEach((image) => form.append("images", image));
    const response = await api.post<{ data: Record<string, unknown> }>(
      "/admin/hotels/with-images",
      form,
      { timeout: 120000 },
    );
    return response.data.data;
  },

  getAdminRooms: async (hotelId?: string | number): Promise<Record<string, unknown>[]> => {
    const response = await api.get<{ data: Record<string, unknown>[] }>("/admin/rooms", {
      params: hotelId === undefined ? undefined : { hotel_id: hotelId },
    });
    return response.data.data;
  },

  createAdminRoom: async (payload: AdminRoomRequest): Promise<Record<string, unknown>> => {
    const response = await api.post<{ data: Record<string, unknown> }>("/admin/rooms", payload);
    return response.data.data;
  },

  deleteAdminRoom: async (roomId: string | number): Promise<void> => {
    await api.delete(`/admin/rooms/${roomId}`);
  },

  getVendors: async (): Promise<Array<Record<string, unknown>>> => {
    const response = await api.get<{ data: Record<string, unknown>[] }>("/admin/vendors");
    return response.data.data;
  },

  getVendorDetails: async (vendorId: string | number): Promise<AdminVendorDetails> => {
    const response = await api.get<{ data: AdminVendorDetails }>(
      `/admin/vendors/${vendorId}/details`,
    );
    return response.data.data;
  },

  getVendorMonthlyRevenue: async (
    vendorId: string | number,
    year: number,
    month: number,
  ): Promise<Record<string, unknown>> => {
    const response = await api.get<{ data: Record<string, unknown> }>(
      `/admin/vendors/${vendorId}/revenue`,
      { params: { year, month } },
    );
    return response.data.data;
  },

  approveVendor: async (vendorId: string | number): Promise<Record<string, unknown>> => {
    const response = await api.patch<{ data: Record<string, unknown> }>(`/admin/vendors/${vendorId}/approve`);
    return response.data.data;
  },

  rejectVendor: async (
    vendorId: string | number,
    rejectionReason: string,
  ): Promise<Record<string, unknown>> => {
    const response = await api.patch<{ data: Record<string, unknown> }>(
      `/admin/vendors/${vendorId}/reject`,
      { rejection_reason: rejectionReason },
    );
    return response.data.data;
  },

  /**
   * Get specific user by ID
   * GET /admin/users/{id}
   */
  getUserById: async (id: string | number): Promise<User> => {
    const response = await api.get<{ data: User }>(`/admin/users/${id}`);
    return response.data.data;
  },

  /**
   * Update user info or role
   * PUT /admin/users/{id}
   */
  updateUser: async (id: string | number, payload: AdminUpdateUserRequest): Promise<User> => {
    const response = await api.put<{ data: User }>(`/admin/users/${id}`, payload);
    return response.data.data;
  },

  /**
   * Get pending KYC document verifications
   * GET /admin/kyc/pending
   */
  getPendingKYC: async (): Promise<AdminKYCItem[]> => {
    const response = await api.get<AdminKYCItem[] | { data: AdminKYCItem[] }>("/admin/kyc/pending");
    if (Array.isArray(response.data)) {
      return response.data;
    }
    if ("data" in response.data && Array.isArray(response.data.data)) {
      return response.data.data;
    }
    return [];
  },

  getAnalytics: async (): Promise<Record<string, unknown>> => {
    const response = await api.get<{ data: Record<string, unknown> }>("/admin/analytics");
    return response.data.data;
  },

  /**
   * Approve a user's KYC verification
   * PATCH /admin/kyc/{id}/approve
   */
  approveKYC: async (kycId: string | number): Promise<{ success: boolean; message: string }> => {
    const response = await api.patch<{ success: boolean; message: string }>(
      `/admin/kyc/${kycId}/approve`
    );
    return response.data;
  },

  /**
   * Reject a user's KYC verification
   * PATCH /admin/kyc/{id}/reject
   */
  rejectKYC: async (
    kycId: string | number,
    rejectionReason: string,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await api.patch<{ success: boolean; message: string }>(
      `/admin/kyc/${kycId}/reject`,
      { rejection_reason: rejectionReason },
    );
    return response.data;
  },

  /**
   * Get all system bookings for operations
   * GET /admin/booking
   */
  getAdminBookings: async (): Promise<Booking[]> => {
    const limit = 100;
    const firstPage = await api.get<{
      data: Record<string, unknown>[];
      total_page?: number;
    }>("/admin/booking", { params: { page: 1, limit } });
    const totalPages = Number(firstPage.data.total_page ?? 1);
    if (!Number.isSafeInteger(totalPages) || totalPages < 0) {
      throw new Error("Admin bookings returned an invalid page count.");
    }
    if (totalPages === 0) return [];

    const bookings = [...firstPage.data.data];
    for (let page = 2; page <= totalPages; page += 1) {
      const response = await api.get<{
        data: Record<string, unknown>[];
      }>("/admin/booking", { params: { page, limit } });
      bookings.push(...response.data.data);
    }

    return bookings.map(toAdminBooking);
  },

  updateCheckInVerification: async (
    bookingId: string | number,
    decision: "verified" | "rejected",
  ): Promise<void> => {
    await api.patch(`/admin/booking/${bookingId}/check-in-verification`, { decision });
  },

  updateBookingStatus: async (
    bookingId: string | number,
    status: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled" | "completed",
  ): Promise<Booking> => {
    const response = await api.patch<{ data: Booking }>(`/admin/booking/${bookingId}/status`, { status });
    return response.data.data;
  },
};

export default adminApi;
