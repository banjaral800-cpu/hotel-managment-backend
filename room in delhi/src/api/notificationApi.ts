import api from "./axios";

export interface CustomerNotification {
  id: number;
  type: string;
  title: string;
  message: string;
  booking_id?: number;
  read: boolean;
  created_at: string;
}

export const notificationApi = {
  getNotifications: async (): Promise<CustomerNotification[]> => {
    const response = await api.get<{ data: CustomerNotification[] }>(
      "/booking/notifications",
    );
    return response.data.data;
  },

  markRead: async (id: number): Promise<void> => {
    await api.patch(`/booking/notifications/${id}/read`);
  },

  markAllRead: async (): Promise<void> => {
    await api.patch("/booking/notifications/read-all");
  },
};
