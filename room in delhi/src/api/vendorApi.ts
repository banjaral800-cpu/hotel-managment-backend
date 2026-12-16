import api, { unwrapApiData } from "./axios";
import type { AdminKYCItem, Booking, Vendor, VendorRevenueStats } from "../types";

/**
 * Vendor / Host API Service
 * - POST /vendor/onboard
 * - GET  /vendor/profile
 * - GET  /vendor/hotels
 * - GET  /vendor/bookings
 * - GET  /vendor/revenue
 */
export const vendorApi = {
  /**
   * Onboard as a new host / vendor
   * POST /api/v1/vendors/onboard
   */
  onboard: async (payload: {
    business_name?: string;
    gst_number?: string;
    pan_number?: string;
    commission_rate?: number;
    bank_account?: {
      account_no: string;
      ifsc_code: string;
      bank_address: string;
      account_holder_name: string;
    };
  }): Promise<Vendor> => {
    const response = await api.post<{
      data: Vendor;
      access_token?: string;
      refresh_token?: string;
    }>("/vendors/onboard", payload);
    if (response.data.access_token) {
      localStorage.setItem("ACCESS_TOKEN", response.data.access_token);
      localStorage.setItem("token", response.data.access_token);
    }
    if (response.data.refresh_token) {
      localStorage.setItem("REFRESH_TOKEN", response.data.refresh_token);
    }
    return unwrapApiData(response.data);
  },

  getApplication: async (): Promise<Vendor | null> => {
    const response = await api.get<{ data: Vendor | null }>("/vendors/application");
    return unwrapApiData(response.data);
  },

  getKYC: async (): Promise<AdminKYCItem[]> => {
    const response = await api.get<{ data: AdminKYCItem[] }>("/vendors/kyc");
    return unwrapApiData(response.data);
  },

submitKYC: async (payload: {
  type: string;
  doc_number: string;
  front_image: File;
  back_image?: File;
}): Promise<AdminKYCItem> => {
  const formData = new FormData();

  formData.append("type", payload.type);
  formData.append("doc_number", payload.doc_number);
  formData.append("front_image", payload.front_image);

  if (payload.back_image) {
    formData.append("back_image", payload.back_image);
  }

  const response = await api.post(
    "/vendors/kyc",
    formData
  );

  return unwrapApiData(response.data);
},

 

  /**
   * Get current logged-in vendor's profile
  * GET /api/v1/vendors/profile
   */
  getProfile: async (): Promise<Vendor> => {
    const response = await api.get<{ data: Vendor }>("/vendors/profile");
    return unwrapApiData(response.data);
  },

  /**
   * Get hotels owned/managed by current vendor
   * GET /api/v1/vendors/hotels
   */
  getVendorHotels: async (): Promise<Record<string, unknown>[]> => {
    const response = await api.get<{ data: Record<string, unknown>[] }>("/vendors/hotels");
    return unwrapApiData(response.data);
  },

  updateBookingStatus: async (
    bookingId: string | number,
    status: "confirmed" | "cancelled",
  ): Promise<Booking> => {
    const response = await api.patch<{ data: Booking }>(`/vendors/bookings/${bookingId}/status`, { status });
    return unwrapApiData(response.data);
  },

  requestCheckIn: async (bookingId: string | number): Promise<void> => {
    await api.post(`/vendors/bookings/${bookingId}/check-in-request`);
  },

  /**
   * Get bookings placed on current vendor's cars
  * GET /api/v1/vendors/bookings
   */
  getVendorBookings: async (): Promise<Booking[]> => {
    const response = await api.get<Booking[]>("/vendors/bookings");
    return unwrapApiData(response.data);
  },

  /**
   * Get vendor revenue analytics and pending payout
  * GET /api/v1/vendors/revenue
   */
  getRevenue: async (): Promise<VendorRevenueStats> => {
    const response = await api.get<{ data: VendorRevenueStats }>("/vendors/revenue");
    return unwrapApiData(response.data);
  },
};

export default vendorApi;
