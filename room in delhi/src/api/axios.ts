
import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  type AxiosResponse,
} from "axios";

// ======================================================
// API CONFIGURATION
// ======================================================

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:9000/api/v1";

export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: {
    Accept: "application/json",
  },
});

// ======================================================
// API RESPONSE TYPE
// ======================================================

export function unwrapApiData<T>(payload: T | { data: T }): T {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "data" in payload
  ) {
    return payload.data as T;
  }

  return payload as T;
}

// ======================================================
// TOKEN HELPERS
// ======================================================

const getAccessToken = (): string | null => {
  return (
    localStorage.getItem("ACCESS_TOKEN") ||
    localStorage.getItem("token") ||
    localStorage.getItem("rid_token")
  );
};

const getRefreshToken = (): string | null => {
  return localStorage.getItem("REFRESH_TOKEN");
};

const saveAccessToken = (token: string) => {
  localStorage.setItem("ACCESS_TOKEN", token);
  localStorage.setItem("token", token);
};

const saveRefreshToken = (token: string) => {
  localStorage.setItem("REFRESH_TOKEN", token);
};

const clearAuth = () => {
  localStorage.removeItem("ACCESS_TOKEN");
  localStorage.removeItem("REFRESH_TOKEN");
  localStorage.removeItem("token");
  localStorage.removeItem("rid_token");
  localStorage.removeItem("rid_user");

  window.dispatchEvent(new Event("auth:session_expired"));
};

// ======================================================
// REFRESH TOKEN QUEUE
// ======================================================

let isRefreshing = false;

let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (
  error: unknown,
  token: string | null = null
) => {
  failedQueue.forEach((promise) => {
    if (error || !token) {
      promise.reject(error || new Error("Token refresh failed"));
    } else {
      promise.resolve(token);
    }
  });

  failedQueue = [];
};

// ======================================================
// REQUEST INTERCEPTOR
// ======================================================

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // JSON and FormData support
    if (config.data instanceof FormData) {
      config.headers.delete("Content-Type");
    } else {
      config.headers.set(
        "Content-Type",
        "application/json"
      );
    }

    config.headers.set(
      "X-Client",
      "RoomsInDelhi-React/3.0"
    );

    if (import.meta.env.DEV) {
      console.log(
        `[API REQUEST] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`
      );
    }

    return config;
  },

  (error: AxiosError) => {
    console.error("[API REQUEST ERROR]", error);
    return Promise.reject(error);
  }
);

// ======================================================
// RESPONSE INTERCEPTOR
// ======================================================

api.interceptors.response.use(
  (response: AxiosResponse) => {
    if (import.meta.env.DEV) {
      console.log(
        `[API RESPONSE ${response.status}]`,
        response.config.url,
        response.data
      );
    }

    return response;
  },

  async (
    error: AxiosError<{
      detail?: string | Array<{
        loc?: (string | number)[];
        msg?: string;
        type?: string;
      }>;
      message?: string;
    }>
  ) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    const status = error.response?.status;
    const responseData = error.response?.data;

    // ==================================================
    // READABLE ERROR MESSAGE
    // ==================================================

    let friendlyMessage = "An unexpected error occurred.";

    if (responseData?.detail) {
      if (typeof responseData.detail === "string") {
        friendlyMessage = responseData.detail;
      } else if (Array.isArray(responseData.detail)) {
        friendlyMessage = responseData.detail
          .map((item) => {
            const field = item.loc?.join(".");
            return `${field ? field + ": " : ""}${item.msg || "Invalid value"}`;
          })
          .join(", ");
      }
    } else if (responseData?.message) {
      friendlyMessage = responseData.message;
    } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      friendlyMessage = "The request timed out. Photo uploads can take longer; please try again.";
    } else if (!error.response) {
      friendlyMessage =
        `Cannot connect to FastAPI backend at ${BASE_URL}. Check that the backend is running and CORS is configured.`;
    } else if (error.message) {
      friendlyMessage = error.message;
    }

    // ==================================================
    // 401 UNAUTHORIZED - TOKEN REFRESH
    // ==================================================

    const isRefreshRequest =
      originalRequest?.url?.includes("/auth/refresh");

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isRefreshRequest
    ) {
      const refreshToken = getRefreshToken();

      if (!refreshToken) {
        clearAuth();

        return Promise.reject(
          new Error(friendlyMessage)
        );
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            originalRequest.headers.Authorization =
              `Bearer ${newToken}`;

            return api(originalRequest);
          })
          .catch((refreshError) => {
            return Promise.reject(refreshError);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post(
          `${BASE_URL}/auth/refresh`,
          null,
          {
            headers: {
              Authorization: `Bearer ${refreshToken}`,
            },
            timeout: 30000,
          }
        );

        const data = refreshResponse.data;

        const newAccessToken =
          data.access_token || data.token;

        if (!newAccessToken) {
          throw new Error("New access token not received");
        }

        saveAccessToken(newAccessToken);

        if (data.refresh_token) {
          saveRefreshToken(data.refresh_token);
        }

        api.defaults.headers.common.Authorization =
          `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);

        originalRequest.headers.Authorization =
          `Bearer ${newAccessToken}`;

        return api(originalRequest);

      } catch (refreshError) {
        processQueue(refreshError, null);
        clearAuth();

        return Promise.reject(refreshError);

      } finally {
        isRefreshing = false;
      }
    }

    // ==================================================
    // ERROR STATUS HANDLING
    // ==================================================

    switch (status) {
      case 400:
        console.warn("[400 BAD REQUEST]", friendlyMessage);
        break;

      case 401:
        console.warn("[401 UNAUTHORIZED]", friendlyMessage);
        break;

      case 403:
        console.warn("[403 FORBIDDEN]", friendlyMessage);
        break;

      case 404:
        console.warn("[404 NOT FOUND]", friendlyMessage);
        break;

      case 422:
        console.warn("[422 VALIDATION ERROR]", friendlyMessage);
        break;

      case 500:
        console.error("[500 INTERNAL SERVER ERROR]", friendlyMessage);
        break;

      default:
        if (status && status >= 500) {
          console.error("[SERVER ERROR]", friendlyMessage);
        }
    }

    const enhancedError = new Error(friendlyMessage) as
      Error & { status?: number };

    enhancedError.status = status;

    return Promise.reject(enhancedError);
  }
);

// ======================================================
// EXPORT
// ======================================================

export default api;
