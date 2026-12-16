import api, { unwrapApiData } from "./axios";
import type { Booking } from "../types";

export interface CreateBookingRequest {
  hotel_id: number;
  room_id: number;
  check_in: string;
  check_out: string;
  adults?: number;
  children?: number;
  total_rooms?: number;
  base_amount: number;
  discount_amount?: number;
  tax_amount?: number;
  total_amount: number;
  coupon_id?: number;
  special_requests?: string;
}

interface BackendBookingRecord {
  id: number;
  booking_number: string;
  user_id: number;
  hotel_id: number;
  room_id: number;
  check_in: string;
  check_out: string;
  total_nights?: number;
  adults?: number;
  children?: number;
  total_rooms?: number;
  base_amount: number | string;
  discount_amount: number | string;
  tax_amount: number | string;
  total_amount: number | string;
  status: string;
  created_at?: string;
  payment_status?: string;
  special_requests?: string | null;
  cancellation_reason?: string | null;
  user?: {
    name?: string;
    email?: string;
    mobile?: string;
  } | null;
  hotel?: {
    name?: string;
    address?: string;
    city?: string;
    contact_number?: string;
    email?: string | null;
  } | null;
  room?: {
    name?: string;
    room_number?: string;
    room_type?: string;
    bed_type?: string;
    capacity?: number;
    description?: string | null;
    price_per_night?: number | string;
  } | null;
}

const bookingStatuses: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "Checked In",
  checked_out: "Checked Out",
  completed: "Completed",
  cancelled: "Cancelled",
};

const toBooking = (record: BackendBookingRecord): Booking => {
  const nights = record.total_nights ?? Math.max(
    1,
    Math.ceil(
      (new Date(record.check_out).getTime() - new Date(record.check_in).getTime()) /
        (24 * 60 * 60 * 1000),
    ),
  );
  const status = record.status.toLowerCase();
  const hotel = record.hotel;
  const room = record.room;

  return {
    id: String(record.id),
    bookingNumber: record.booking_number,
    roomId: String(record.room_id),
    room_id: record.room_id,
    carId: String(record.room_id),
    roomName: room?.name || "Hotel room",
    hotelName: hotel?.name || "",
    carName: room?.name || "Hotel room",
    carImage: "",
    city: hotel?.city || "",
    hotelAddress: hotel?.address || "",
    hotelContactNumber: hotel?.contact_number || "",
    hotelEmail: hotel?.email || "",
    roomNumber: room?.room_number || "",
    roomType: room?.room_type || "",
    bedType: room?.bed_type || "",
    roomCapacity: room?.capacity,
    roomDescription: room?.description || "",
    roomPricePerNight: room?.price_per_night === undefined
      ? undefined
      : Number(room.price_per_night),
    pickup: record.check_in,
    dropoff: record.check_out,
    nights,
    durationHours: nights * 24,
    guests: (record.adults ?? 1) + (record.children ?? 0),
    roomsCount: record.total_rooms ?? 1,
    adults: record.adults ?? 1,
    children: record.children ?? 0,
    guestName: record.user?.name || "Guest",
    guestPhone: record.user?.mobile || "",
    guestEmail: record.user?.email || "",
    baseFare: Number(record.base_amount),
    taxesFee: Number(record.tax_amount),
    discount: Number(record.discount_amount),
    total: Number(record.total_amount),
    status: bookingStatuses[status] || record.status,
    paymentId: "",
    paymentMethod: record.payment_status || "pending",
    paymentStatus: record.payment_status || "pending",
    specialRequests: record.special_requests || "",
    cancellationReason: record.cancellation_reason || "",
    createdAt: record.created_at || "",
  };
};

/**
 * Booking API Service
 * - POST  /booking
 * - GET   /booking/my-bookings
 * - GET   /booking/{id}
 * - PATCH /admin/booking/{id}/status
 * - PATCH /booking/{id}/cancel
 */
export const bookingApi = {
  /**
   * Create a booking request
  * POST /booking
   */
  createBooking: async (payload: CreateBookingRequest): Promise<Booking> => {
    const response = await api.post<{ data: BackendBookingRecord }>("/booking", payload);
    return toBooking(unwrapApiData(response.data));
  },

  /**
   * Get user bookings or all accessible bookings
  * GET /booking/my-bookings
   */
  getBookings: async (params?: { user_id?: string | number; status?: string }): Promise<Booking[]> => {
    const response = await api.get<{ data: BackendBookingRecord[] }>("/booking/my-bookings");
    const data = unwrapApiData(response.data);
    const bookings = data.map(toBooking);
    return params?.status
      ? bookings.filter((booking) => booking.status.toLowerCase() === params.status?.toLowerCase())
      : bookings;
  },

  /**
   * Get specific booking details
  * GET /booking/{id}
   */
  getBookingById: async (id: string): Promise<Booking> => {
    const response = await api.get<{ data: BackendBookingRecord }>(`/booking/${id}`);
    return toBooking(unwrapApiData(response.data));
  },

  /**
  * Update a booking status as an administrator
  * PATCH /admin/booking/{id}/status
   */
  updateBookingStatus: async (
    id: string,
    status: "Confirmed" | "Ongoing" | "Checked In" | "Checked Out" | "Completed" | "Cancelled" | string
  ): Promise<Booking> => {
    const normalizedStatus = status.toLowerCase().replace(/ /g, "_");
    const backendStatus = normalizedStatus === "ongoing" ? "checked_in" : normalizedStatus;
    const response = await api.patch<{ data: BackendBookingRecord }>(`/admin/booking/${id}/status`, { status: backendStatus });
    return toBooking(unwrapApiData(response.data));
  },

  /**
   * Cancel booking
  * PATCH /booking/{id}/cancel
   */
  cancelBooking: async (id: string, reason?: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.patch<{ data: BackendBookingRecord; message: string }>(
      `/booking/${id}/cancel`,
      { cancellation_reason: reason || "Cancelled by user" },
    );
    const data = toBooking(unwrapApiData(response.data));
    return { success: true, message: response.data.message || `Booking ${data.id} cancelled` };
  },

  extendBooking: async (id: string | number, newDate: string): Promise<Booking> => {
    const response = await api.patch<{ data: BackendBookingRecord }>(`/booking/${id}/extend`, { new_date: newDate });
    return toBooking(unwrapApiData(response.data));
  },
};

export default bookingApi;
