import api from "./api";

// Register new shop for authenticated vendor
export const createShop = async (shopData) => {
  const response = await api.post("/shops", shopData);
  return response.data;
};

// Get current vendor's shop
export const getMyShop = async () => {
  const response = await api.get("/shops/me");
  return response.data;
};

// Update current vendor's shop
export const updateMyShop = async (shopData) => {
  const response = await api.put("/shops/me", shopData);
  return response.data;
};

// Delete current vendor's registered shop
export const deleteMyShop = async () => {
  const response = await api.delete("/shops/me");
  return response.data;
};

// Public shop lookup by shopId or id
export const getPublicShopById = async (shopId, options = {}) => {
  const response = await api.get(`/shops/public/${shopId}`, options);
  return response.data;
};

// Public search for nearby shops (by query or GPS) — supports AbortSignal & pagination
export const searchNearbyShops = async (params = {}, options = {}) => {
  const response = await api.get("/shops/search", { params, timeout: 8000, ...options });
  return response.data;
};

// Reverse geocode strictly through the server proxy (keeps any third-party API keys server-side,
// leverages Redis caching & circuit breakers on the backend).
export const reverseGeocode = async (lat, lng, options = {}) => {
  const latitude = parseFloat(lat);
  const longitude = parseFloat(lng);
  if (isNaN(latitude) || isNaN(longitude)) return "";

  try {
    const response = await api.get("/shops/reverse-geocode", {
      params: { lat: latitude, lng: longitude },
      timeout: 8000,
      ...options,
    });
    if (response.data?.success && response.data?.address?.trim()) {
      return response.data.address.trim();
    }
  } catch {
    // Graceful coordinate fallback
  }
  return `Location near GPS (${latitude.toFixed(6)}, ${longitude.toFixed(6)})`;
};
