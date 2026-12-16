import api, { unwrapApiData } from "./axios";
import type { Location } from "../types";

/**
 * Location API Service
 * - GET  /city/cities/{city_id}/locations
 * - POST /city/cities/{city_id}/locations
 */
export const locationApi = {
  /**
   * Get all pickup/delivery hub locations in a city
  * GET /city/cities/{city_id}/locations
   */
  getLocationsByCity: async (cityId: string | number): Promise<Location[]> => {
    const response = await api.get<Location[]>(`/city/cities/${cityId}/locations`);
    return unwrapApiData(response.data);
  },

  /**
   * Create a new hub location in a city
  * POST /city/cities/{city_id}/locations
  * Body: { city_id, name, address, lat, lng }
   */
  createLocation: async (
    cityId: string | number,
    payload: { name: string; address?: string; latitude?: number; longitude?: number }
  ): Promise<Location> => {
    const response = await api.post<{ data: Location }>(
      `/city/cities/${cityId}/locations`,
      {
        city_id: Number(cityId),
        name: payload.name,
        address: payload.address,
        lat: payload.latitude,
        lng: payload.longitude,
      },
    );
    return unwrapApiData(response.data);
  },
};

export default locationApi;
