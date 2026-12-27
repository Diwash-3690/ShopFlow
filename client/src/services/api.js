import axios from "axios";

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://shopflow-2fxx.onrender.com/api"
).replace(/\/+$/, "");

const DEFAULT_TIMEOUT_MS = 12_000;
const CSRF_COOKIE_NAME = "shopflow_csrf";
const SAFE_METHODS = new Set(["get", "head", "options"]);

export function readCookie(name) {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

export function friendlyErrorMessage(error) {
  if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
    return "The server took too long to respond. Please check your connection and try again.";
  }
  if (error?.response?.status === 429) {
    return error.response.data?.message || "Too many requests. Please wait a moment and try again.";
  }
  if (error?.response?.status === 503) {
    return error.response.data?.message || "Service is temporarily unavailable. Please try again shortly.";
  }
  if (error?.response?.status === 504) {
    return error.response.data?.message || "Request timed out on the server. Please try again.";
  }
  if (!error?.response && typeof navigator !== "undefined" && navigator.onLine === false) {
    return "You appear to be offline. Please reconnect and try again.";
  }
  return error?.response?.data?.message || error?.message || "Something went wrong.";
}

const api = axios.create({
  baseURL: API_BASE,
  timeout: DEFAULT_TIMEOUT_MS,
  withCredentials: true, // Send HttpOnly Secure cookies automatically
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshInFlight = null;

async function attemptSessionRefresh() {
  if (!refreshInFlight) {
    refreshInFlight = axios
      .post(
        `${API_BASE}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 8000,
          headers: { "X-CSRF-Token": readCookie(CSRF_COOKIE_NAME) },
        }
      )
      .then((res) => {
        if (res.data?.token) {
          // Keep Bearer fallback synced only when server returns one during cookie migration
          localStorage.setItem("token", res.data.token);
        }
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

api.interceptors.request.use((config) => {
  // Attach Bearer token as fallback for cross-origin contexts where third-party cookies are restricted
  const token = localStorage.getItem("token");
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Attach CSRF double-submit header on all state-changing requests
  const method = String(config.method || "get").toLowerCase();
  if (!SAFE_METHODS.has(method)) {
    const csrfToken = readCookie(CSRF_COOKIE_NAME);
    if (csrfToken && !config.headers["X-CSRF-Token"]) {
      config.headers["X-CSRF-Token"] = csrfToken;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    const status = error.response?.status;
    const method = String(config.method || "get").toLowerCase();

    // 1. Safe single retry with jitter for transient GET failures (502/503/504/network timeout)
    const isTransient = !status || status === 502 || status === 503 || status === 504;
    if (SAFE_METHODS.has(method) && isTransient && !config._retried && !axios.isCancel(error)) {
      config._retried = true;
      const delayMs = 300 + Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return api.request(config);
    }

    // 2. Transparent access-token refresh once on 401 before kicking user to login
    const isAuthEndpoint =
      typeof config.url === "string" &&
      (config.url.includes("/auth/refresh") ||
        config.url.includes("/login") ||
        config.url.includes("/register"));

    if (status === 401 && !config._refreshRetried && !isAuthEndpoint) {
      config._refreshRetried = true;
      const refreshed = await attemptSessionRefresh();
      if (refreshed) {
        return api.request(config);
      }

      const path = window.location.pathname;
      if (
        path.startsWith("/vendor/dashboard") ||
        path.startsWith("/vendor/products") ||
        path.startsWith("/vendor/categories") ||
        path.startsWith("/vendor/orders") ||
        path.startsWith("/vendor/pos") ||
        path.startsWith("/customer/dashboard")
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        localStorage.removeItem("user");
        localStorage.removeItem("shop");
        const redirectPath = path.startsWith("/vendor") ? "/vendor/login" : "/customer/login";
        window.location.replace(redirectPath);
      }
    }

    error.friendlyMessage = friendlyErrorMessage(error);
    return Promise.reject(error);
  }
);

export { API_BASE, DEFAULT_TIMEOUT_MS };
export default api;
