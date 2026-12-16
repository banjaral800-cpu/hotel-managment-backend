import api, { unwrapApiData } from "./axios";
import { roomApi } from "./roomApi";
import type { Room } from "../types";

export interface HotelRecord {
  id: number;
  name: string;
  city?: string;
  area?: string;
  address?: string;
  description?: string;
  image?: string;
  images: string[];
  rating?: number;
  price?: number;
  amenities?: string[];
  status?: string;
  [key: string]: unknown;
}

export interface CreateHotelRequest {
  name: string;
  hotel_type: "hotel" | "resort" | "guest_house" | "hostel" | "villa" | "apartment";
  vendor_id: number;
  city_id: number;
  location_id: number;
  address: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  description?: string;
  contact_email?: string;
  contact_mobile?: string;
  amenities?: Record<string, unknown>;
  images?: string[];
  status?: "pending" | "approved" | "rejected" | "active" | "inactive";
  is_featured?: boolean;
}

export type UpdateHotelRequest = Partial<Omit<CreateHotelRequest, "vendor_id" | "hotel_type">> & {
  hotel_type?: CreateHotelRequest["hotel_type"];
};

export const hotelApi = {
  getHotels: async (params?: { page_no?: number; page_size?: number }): Promise<HotelRecord[]> => {
    const response = await api.get<{ hotels: HotelRecord[] }>("/hotel", {
      params: { page_no: 1, page_size: 100, ...params },
    });
    return response.data.hotels;
  },

  getHotelsByCity: async (cityId: string | number): Promise<HotelRecord[]> => {
    const response = await api.get<{ data: HotelRecord[] }>(`/hotel/city/${cityId}`);
    return unwrapApiData(response.data);
  },

  getHotelById: async (id: string | number): Promise<HotelRecord> => {
    const response = await api.get<{ data: HotelRecord }>(`/hotel/${id}`);
    return unwrapApiData(response.data);
  },

  uploadImage: async (file: File, hotelId: string | number): Promise<string> => {
    const form = new FormData();
    form.append("image", file);
    const response = await api.post<{ data: { url: string } }>("/hotel/upload-image", form, {
      params: { hotel_id: hotelId },
    });
    return unwrapApiData(response.data).url;
  },

  createHotelWithImages: async (
    payload: CreateHotelRequest,
    images: File[],
  ): Promise<HotelRecord> => {
    const form = new FormData();
    form.append("hotel_data_json", JSON.stringify({ ...payload, images: [] }));
    images.forEach((image) => form.append("images", image));
    const response = await api.post<{ data: HotelRecord }>("/hotel/with-images", form, {
      timeout: 120000,
    });
    return unwrapApiData(response.data);
  },

  createHotel: async (payload: CreateHotelRequest): Promise<HotelRecord> => {
    const response = await api.post<{ data: HotelRecord }>("/hotel", payload);
    return unwrapApiData(response.data);
  },

  updateHotel: async (id: string | number, payload: UpdateHotelRequest): Promise<HotelRecord> => {
    const response = await api.put<{ data: HotelRecord }>(`/hotel/${id}`, payload);
    return unwrapApiData(response.data);
  },

  deleteHotel: async (id: string | number): Promise<unknown> => {
    const response = await api.delete<{ data: unknown }>(`/hotel/${id}`);
    return unwrapApiData(response.data);
  },

  updateHotelStatus: async (
    id: string | number,
    status: "pending" | "approved" | "rejected" | "active" | "inactive",
  ): Promise<HotelRecord> => {
    const response = await api.patch<{ data: HotelRecord }>(`/hotel/${id}/status`, null, {
      params: { status_value: status },
    });
    return unwrapApiData(response.data);
  },

  getRoomsByHotel: async (hotelId: string | number): Promise<Record<string, unknown>[]> => {
    const response = await api.get<{ data: Record<string, unknown>[] }>(`/hotel/${hotelId}/rooms`);
    return unwrapApiData(response.data);
  },

  getRooms: (params?: { city?: string; locality?: string; category?: string; bedType?: string; checkIn?: string; checkOut?: string }): Promise<Room[]> =>
    roomApi.getRooms(params),

  getRoomsByCity: (cityId: string | number): Promise<Room[]> => roomApi.getRoomsByLocality(cityId),

  getRoomById: (id: string | number): Promise<Room> => roomApi.getRoomById(id),

  createRoom: (payload: Parameters<typeof roomApi.createRoom>[0]): Promise<Room> => roomApi.createRoom(payload),

  updateRoom: (id: string | number, payload: Partial<Room>): Promise<Room> => roomApi.updateRoom(id, payload),

  updateRoomStatus: (id: string | number, status: string): Promise<Room> => roomApi.updateRoomStatus(id, status),

  checkRoomAvailability: (id: string | number, params?: { checkIn?: string; checkOut?: string; pickup?: string; dropoff?: string }) =>
    roomApi.checkRoomAvailability(id, params),

  deleteRoom: (id: string | number) => roomApi.deleteRoom(id),
};

export default hotelApi;