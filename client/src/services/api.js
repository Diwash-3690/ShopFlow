import axios from "axios";

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://shopflow-2fxx.onrender.com/api"
).replace(/\/+$/, "");

const DEFAULT_TIMEOUT_MS = 45_000; // Covers Render free-tier cold start wake-ups without hanging forever
const CSRF_COOKIE_NAME = "shopflow_csrf";
const CSRF_STORAGE_KEY = "shopflow_csrf_token";
const SAFE_METHODS = new Set(["get", "head", "options"]);

let inMemoryCsrfToken = "";

export function readCookie(name) {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

export function setCsrfToken(token) {
  if (typeof token !== "string" || !token) return;
  inMemoryCsrfToken = token;
  try {
    sessionStorage.setItem(CSRF_STORAGE_KEY, token);
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export function getCsrfToken() {
  if (inMemoryCsrfToken) return inMemoryCsrfToken;
  try {
    const stored = sessionStorage.getItem(CSRF_STORAGE_KEY);
    if (stored) {
      inMemoryCsrfToken = stored;
      return stored;
    }
  } catch {
    // ignore
  }
  // Fallback for same-origin deployments where document.cookie can read shopflow_csrf
  return readCookie(CSRF_COOKIE_NAME);
}

export function friendlyErrorMessage(error) {
  if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
    return "The server took too long to respond (it may be waking up). Please try again in a few seconds.";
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

async function fetchCsrfTokenFromServer() {
  try {
    const res = await axios.get(`${API_BASE}/auth/csrf`, {
      withCredentials: true,
      timeout: 15_000,
    });
    if (res.data?.csrfToken) {
      setCsrfToken(res.data.csrfToken);
      return res.data.csrfToken;
    }
  } catch {
    // ignore
  }
  return "";
}

async function attemptSessionRefresh() {
  if (!refreshInFlight) {
    refreshInFlight = axios
      .post(
        `${API_BASE}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 15_000,
          headers: { "X-CSRF-Token": getCsrfToken() },
        }
      )
      .then((res) => {
        if (res.data?.csrfToken) {
          setCsrfToken(res.data.csrfToken);
        }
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

  // Attach CSRF double-submit header on all state-changing requests (works cross-origin via stored JSON token)
  const method = String(config.method || "get").toLowerCase();
  if (!SAFE_METHODS.has(method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken && !config.headers["X-CSRF-Token"]) {
      config.headers["X-CSRF-Token"] = csrfToken;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response?.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
    }
    return response;
  },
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

    // 1b. Cross-origin CSRF recovery: fetch fresh CSRF token from server once & retry mutation
    if (
      status === 403 &&
      error.response?.data?.code === "CSRF_TOKEN_INVALID" &&
      !config._csrfRetried &&
      !SAFE_METHODS.has(method)
    ) {
      config._csrfRetried = true;
      const fresh = await fetchCsrfTokenFromServer();
      if (fresh) {
        config.headers = { ...(config.headers || {}), "X-CSRF-Token": fresh };
        return api.request(config);
      }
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
