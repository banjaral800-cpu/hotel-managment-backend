import api, { unwrapApiData } from "./axios";
import type { City } from "../types";

/**
 * City API Service
 * - GET  /city/cities
 * - POST /city/cities
 */
export const cityApi = {
  /**
   * Fetch all operating cities
  * GET /city/cities
   */
  getCities: async (): Promise<City[]> => {
    const response = await api.get<{ items: City[] } | City[]>("/city/cities");
    const data = unwrapApiData(response.data);
    return Array.isArray(data) ? data : data.items;
  },

  /**
   * Create a new city
  * POST /city/cities
  * Body: { name, state, country, is_active }
   */
  createCity: async (payload: Pick<City, "name" | "state"> & Partial<Pick<City, "is_active">> & { country?: string }): Promise<City> => {
    const response = await api.post<{ data: City }>("/city/cities", payload);
    return unwrapApiData(response.data);
  },
};

export default cityApi;
