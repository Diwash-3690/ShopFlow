import axios from "axios";
import { getCsrfToken, setCsrfToken, friendlyErrorMessage } from "./api";

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://shopflow-2fxx.onrender.com/api"
).replace(/\/+$/, "");

const adminApi = axios.create({
  baseURL: `${API_BASE}/admin`,
  timeout: 45_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("adminToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const method = String(config.method || "get").toLowerCase();
  if (!["get", "head", "options"].includes(method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken) config.headers["X-CSRF-Token"] = csrfToken;
  }
  return config;
});

adminApi.interceptors.response.use(
  (res) => {
    if (res?.data?.csrfToken) {
      setCsrfToken(res.data.csrfToken);
    }
    return res;
  },
  (err) => {
    err.friendlyMessage = friendlyErrorMessage(err);
    return Promise.reject(err);
  }
);

export const adminLogin = async (identifier, password) => {
  const response = await adminApi.post("/login", { identifier, password });
  if (response.data?.token) {
    localStorage.setItem("adminToken", response.data.token);
    localStorage.setItem("adminUser", JSON.stringify(response.data.admin));
  }
  return response.data;
};

export const adminLogout = () => {
  adminApi.post("/logout").catch(() => {});
  localStorage.removeItem("adminToken");
  localStorage.removeItem("adminUser");
};

export const getAdminUser = () => {
  const user = localStorage.getItem("adminUser");
  if (!user || user === "undefined" || user === "null") return null;
  try {
    return JSON.parse(user);
  } catch {
    return null;
  }
};

export const isAdminAuthenticated = () => {
  return !!localStorage.getItem("adminToken") || !!localStorage.getItem("adminUser");
};

export const getAdminStats = async (options = {}) => {
  const response = await adminApi.get("/stats", options);
  return response.data;
};

export const getAdminMetrics = async (params = {}, options = {}) => {
  const response = await adminApi.get("/metrics", { params, ...options });
  return response.data;
};

export const getAdminOps = async (options = {}) => {
  const response = await adminApi.get("/ops", options);
  return response.data;
};

export const getAdminReports = async (params = {}, options = {}) => {
  const response = await adminApi.get("/reports", { params, ...options });
  return response.data;
};

export const updateReportStatus = async (reportId, payload) => {
  const response = await adminApi.patch(`/reports/${reportId}`, payload);
  return response.data;
};

export const getAdminShops = async (params = {}, options = {}) => {
  const response = await adminApi.get("/shops", { params, ...options });
  return response.data;
};

export const toggleShopStatus = async (shopId) => {
  const response = await adminApi.patch(`/shops/${shopId}/toggle-status`);
  return response.data;
};

export const getAdminCustomers = async (params = {}, options = {}) => {
  const response = await adminApi.get("/customers", { params, ...options });
  return response.data;
};

export const toggleCustomerStatus = async (customerId) => {
  const response = await adminApi.patch(`/customers/${customerId}/toggle-status`);
  return response.data;
};

export const updateAdminPassword = async (currentPassword, newPassword) => {
  const response = await adminApi.put("/password", { currentPassword, newPassword });
  return response.data;
};

export default {
  adminLogin,
  adminLogout,
  getAdminUser,
  isAdminAuthenticated,
  getAdminStats,
  getAdminMetrics,
  getAdminOps,
  getAdminReports,
  updateReportStatus,
  getAdminShops,
  toggleShopStatus,
  getAdminCustomers,
  toggleCustomerStatus,
  updateAdminPassword,
};
