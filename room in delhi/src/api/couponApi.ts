import api, { unwrapApiData } from "./axios";

export interface Coupon {
  id?: number;
  code: string;
  type: "flat" | "percentage";
  value: number;
  max_discount?: number;
  min_booking_amount?: number;
  usage_limit?: number;
  used_count?: number;
  user_limit?: number;
  valid_from: string;
  valid_until: string;
  is_active?: boolean;
}

export interface PriceRequest {
  hotel_id: number;
  room_id: number;
  check_in: string;
  check_out: string;
  coupon_code?: string;
}

export const couponApi = {
  getCoupons: async (params?: { page?: number; limit?: number }): Promise<Coupon[]> => {
    const response = await api.get<{ data: Coupon[] }>("/coupon", { params });
    return unwrapApiData(response.data);
  },

  createCoupon: async (payload: Omit<Coupon, "id">): Promise<Coupon> => {
    const response = await api.post<{ data: Coupon }>("/coupon", payload);
    return unwrapApiData(response.data);
  },

  applyCoupon: async (payload: { coupon_id?: number; code: string; booking_amount: number }): Promise<Record<string, unknown>> => {
    const response = await api.post<{ data: Record<string, unknown> }>("/coupon/apply", payload);
    return unwrapApiData(response.data);
  },

  calculatePrice: async (payload: PriceRequest): Promise<Record<string, unknown>> => {
    const response = await api.post<{ data: Record<string, unknown> }>("/coupon/calculate-price", payload);
    return unwrapApiData(response.data);
  },

  deleteCoupon: async (couponId: string | number): Promise<Coupon> => {
    const response = await api.delete<{ data: Coupon }>(`/coupon/${couponId}`);
    return unwrapApiData(response.data);
  },
};

export default couponApi;