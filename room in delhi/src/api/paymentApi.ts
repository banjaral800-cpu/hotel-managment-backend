import api from "./axios";

export interface CreatePaymentOrderResponse {
  order_id: string;
  amount: number;
  currency: string;
  key_id: string;
  booking_id: number;
}

export interface VerifyPaymentRequest {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface VerifyPaymentResponse {
  success: boolean;
  message: string;
  payment_id?: string;
  booking_id?: number;
}

export const paymentApi = {
  createOrder: async (bookingId: string | number): Promise<CreatePaymentOrderResponse> => {
    const response = await api.post<CreatePaymentOrderResponse>("/payment/create-order", {
      booking_id: Number(bookingId),
    });
    return response.data;
  },

  verifyPayment: async (payload: VerifyPaymentRequest): Promise<VerifyPaymentResponse> => {
    const response = await api.post<VerifyPaymentResponse>("/payment/verify", payload);
    return response.data;
  },
};

export default paymentApi;