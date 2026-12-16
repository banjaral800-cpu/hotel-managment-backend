import api from "./axios";
import type { Room } from "../types";

interface BackendRoomRecord {
  id: number;
  hotel_id: number;
  name: string;
  room_number?: string;
  room_type?: string;
  bed_type?: string;
  capacity?: number;
  total_rooms?: number;
  price_per_night?: number;
  status?: string;
  amenities?: string[] | Record<string, boolean>;
  images: string[];
  room_images?: Array<{ url?: string }>;
  hotel?: {
    id?: number;
    name?: string;
    city?: string;
    area?: string;
    address?: string;
  };
}

/**
 * Room API Service (RoomsInDelhi Backend Integration)
 * Public catalog methods return hotels; room management uses /hotel/rooms routes.
 */
const toRoom = (record: BackendRoomRecord): Room => {
  const amenityValues = Array.isArray(record.amenities)
    ? record.amenities
    : Object.entries(record.amenities || {}).filter(([, enabled]) => enabled).map(([name]) => name);
  const displayStatus: Record<string, string> = {
    available: "Available",
    booked: "Occupied",
    maintenance: "Maintenance",
    inactive: "Inactive",
  };
  const bedLabels: Record<string, string> = {
    single: "Single Bed",
    double: "Double Bed",
    queen: "Queen Bed",
    king: "King Bed",
    twin: "Twin Beds",
  };
  const imageUrls = record.images?.length
    ? record.images
    : (record.room_images || [])
        .map((roomImage) => roomImage.url)
        .filter((url): url is string => Boolean(url));
  const image = imageUrls[0] || "";
  return {
  id: String(record.id),
  room_id: record.id,
  hotel_id: record.hotel_id,
  name: record.name,
  hotelName: record.hotel?.name || "Hotel",
  category: record.room_type,
  bedType: bedLabels[record.bed_type || ""] || record.bed_type,
  occupancy: Number(record.capacity || 1),
  total_rooms: record.total_rooms ?? 1,
  roomNumber: record.room_number,
  rating: 0,
  image,
  sides: {
    bed: imageUrls[0] || image,
    bathroom: imageUrls[1] || image,
    view: imageUrls[2] || image,
    interior: imageUrls[3] || image,
  },
  images: imageUrls.map((imageUrl, index) => ({
    image_url: imageUrl,
    room_id: record.id,
    angle: ["bed", "bathroom", "view", "interior"][index] || "other",
  })),
  priceNight: Number(record.price_per_night || 0),
  wasPrice: Number(record.price_per_night || 0),
  city: record.hotel?.city || "",
  locality: record.hotel?.area || "",
  address: record.hotel?.address,
  amenities: amenityValues,
  status: displayStatus[record.status || ""] || record.status,
  priceHr: 0,
  catalogOnly: false,
  };
};

interface RoomWritePayload {
  hotel_id?: number;
  room_name?: string;
  room_number?: string;
  bed_type?: string;
  room_type?: string;
  description?: string;
  capacity?: number;
  total_rooms?: number;
  price_per_night?: number;
  amenities?: Record<string, unknown>;
  images?: string[];
  is_featured?: boolean;
}

const toRoomWritePayload = (payload: Partial<Room> | RoomWritePayload): RoomWritePayload => {
  const data = payload as Partial<Room> & RoomWritePayload;
  const categoryType: Record<string, string> = {
    "deluxe ac": "deluxe",
    "executive suite": "suite",
    "family suite": "family",
    "presidential king": "presidential",
    "budget room": "single",
  };
  const category = data.category?.toLowerCase();
  const bedType = (data.bedType || data.transmission || "double").toLowerCase().replace(" bed", "");
  const amenities = Array.isArray(data.amenities)
    ? Object.fromEntries(data.amenities.map((amenity) => [amenity, true]))
    : data.amenities;

  return {
    hotel_id: data.hotel_id,
    room_name: data.room_name || data.name,
    room_number: data.room_number || data.roomNumber || data.name,
    bed_type: bedType,
    room_type: data.room_type || (category && categoryType[category]) || category,
    description: data.description,
    capacity: data.capacity || data.occupancy,
    total_rooms: data.total_rooms ?? 1,
    price_per_night: data.price_per_night || data.priceNight,
    amenities,
    images: Array.isArray(data.images) ? data.images : undefined,
    is_featured: data.is_featured,
  };
};

export const roomApi = {
  /**
  * Fetch the public hotel catalog. The backend does not expose a public room list.
  * GET /hotel?page_no=1&page_size=100
   */
  getRooms: async (params?: {
    city?: string;
    locality?: string;
    category?: string;
    bedType?: string;
    checkIn?: string;
    checkOut?: string;
  }): Promise<Room[]> => {
    const response = await api.get<{ rooms: BackendRoomRecord[] }>("/hotel/rooms", {
      params: { page_no: 1, page_size: 100 },
    });
    const cityFilter = params?.city?.trim().toLowerCase();
    const categoryFilter = params?.category?.trim().toLowerCase();
    const bedFilter = params?.bedType?.trim().toLowerCase();
    return response.data.rooms
      .map(toRoom)
      .filter((room) => !cityFilter || `${room.city || ""} ${room.locality || ""}`.toLowerCase().includes(cityFilter))
      .filter((room) => !categoryFilter || (room.category || "").toLowerCase().includes(categoryFilter))
      .filter((room) => !bedFilter || (room.bedType || "").toLowerCase().includes(bedFilter));
  },

  /**
   * Fetch rooms in a specific Delhi locality (e.g. Paharganj, Karol Bagh, Aerocity, Connaught Place)
   * GET /hotel/city/{city_id}
   */
  getRoomsByLocality: async (localityId: string | number): Promise<Room[]> => {
    const response = await api.get<{ rooms: BackendRoomRecord[] }>("/hotel/rooms", {
      params: { page_no: 1, page_size: 100, city_id: localityId },
    });
    return response.data.rooms.map(toRoom);
  },

  /**
   * Get single room details
   * GET /rooms/{id}
   */
  getRoomById: async (id: string | number): Promise<Room> => {
    const response = await api.get<{ data: BackendRoomRecord }>(`/hotel/rooms/${id}`);
    return toRoom(response.data.data);
  },

  /**
   * Create new hotel room listing (Hotelier or Admin)
   * POST /rooms
   */
  createRoom: async (payload: (Partial<Room> & { images: string[] }) | RoomWritePayload): Promise<Room> => {
    const response = await api.post<{ data: BackendRoomRecord }>("/hotel/rooms", toRoomWritePayload(payload));
    return toRoom(response.data.data);
  },

  /**
   * Update full room listing
   * PUT /rooms/{id}
   */
  updateRoom: async (id: string | number, payload: Partial<Room> | RoomWritePayload): Promise<Room> => {
    const response = await api.put<{ data: BackendRoomRecord }>(`/hotel/rooms/${id}`, toRoomWritePayload(payload));
    return toRoom(response.data.data);
  },

  /**
  * Update room status. Backend accepts available, booked, maintenance, or inactive.
  * PATCH /hotel/rooms/{id}/status?status_value=...
   */
  updateRoomStatus: async (
    id: string | number,
    status: "Available" | "Occupied" | "Maintenance" | "Cleaning" | "Inactive" | string
  ): Promise<Room> => {
    const normalizedStatus = status.toLowerCase();
    const statusValue = normalizedStatus === "occupied" ? "booked" : normalizedStatus === "cleaning" ? "maintenance" : normalizedStatus;
    const response = await api.patch<{ data: BackendRoomRecord }>(`/hotel/rooms/${id}/status`, null, {
      params: { status_value: statusValue },
    });
    return toRoom(response.data.data);
  },

  /**
   * Check if room is available for given check-in & check-out window
   * GET /rooms/{id}/availability?checkIn=...&checkOut=...
   */
  checkRoomAvailability: async (
    id: string | number,
    params?: { checkIn?: string; checkOut?: string; pickup?: string; dropoff?: string }
  ): Promise<{ available: boolean; nights?: number; estimatedFare?: number; message?: string }> => {
    const response = await api.get<{ data: { available: boolean; nights?: number; estimatedFare?: number; message?: string } }>(
      `/hotel/rooms/${id}/availability`,
      { params: { check_in: params?.checkIn || params?.pickup, check_out: params?.checkOut || params?.dropoff } },
    );
    return response.data.data;
  },

  /**
   * Delete a room listing
   * DELETE /rooms/{id}
   */
  deleteRoom: async (id: string | number): Promise<{ success: boolean; id: string | number }> => {
    const response = await api.delete<{ data: { success: boolean; id: string | number } }>(`/hotel/rooms/${id}`);
    return response.data.data;
  },
};

export default roomApi;
