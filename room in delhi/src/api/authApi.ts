import api from "./axios";
import type { AuthLoginRequest, AuthRegisterRequest, AuthResponse, User } from "../types";

type BackendAuthResponse = {
  access_token: string;
  refresh_token?: string;
  message?: string;
  data?: User;
};

const normalizeAuthResponse = (response: BackendAuthResponse): AuthResponse => ({
  access_token: response.access_token,
  refresh_token: response.refresh_token,
  message: response.message,
  user: response.data,
});

/**
 * Authentication API Service
 * Directly interacts with FastAPI:
 * - POST /auth/register
 * - POST /auth/login
 * - POST /auth/refresh
 * - GET  /auth/me
 */
export const authApi = {
  /**
   * Register a new user
   * POST /auth/register
   * Body: { name, email, mobile, password }
   */
  signup: async (payload: AuthRegisterRequest): Promise<AuthResponse> => {
    const response = await api.post<BackendAuthResponse>("/auth/register", payload);
    return normalizeAuthResponse(response.data);
  },

  /**
   * Log in user with email & password
   * POST /auth/login
   * Body: { email, password }
   */
  login: async (credentials: AuthLoginRequest): Promise<AuthResponse> => {
    const response = await api.post<BackendAuthResponse>("/auth/login", credentials);
    return normalizeAuthResponse(response.data);
  },

  adminLogin: async (credentials: AuthLoginRequest): Promise<AuthResponse> => {
    const response = await api.post<BackendAuthResponse>("/auth/admin/login", credentials);
    return normalizeAuthResponse(response.data);
  },

  adminSignup: async (payload: AuthRegisterRequest): Promise<User> => {
    const response = await api.post<{ data: User }>("/auth/admin/signup", payload);
    return response.data.data;
  },

  /**
   * Refresh JWT token
   * POST /auth/refresh
   * Body: { refresh_token }
   */
  refreshToken: async (refreshToken: string): Promise<AuthResponse> => {
    const response = await api.post<BackendAuthResponse>("/auth/refresh", null, {
      headers: { Authorization: `Bearer ${refreshToken}` },
    });
    return normalizeAuthResponse(response.data);
  },

  /**
   * Get currently authenticated user details
   * GET /auth/me
   */
  getProfile: async (): Promise<User> => {
    const response = await api.get<{ user: User }>("/auth/me");
    return response.data.user;
  },
};

export default authApi;
