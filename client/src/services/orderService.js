import api from "./api";

function generateIdempotencyKey(prefix = "sf") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

// Validate and calculate exact checkout totals from the backend
export const calculateCheckout = async ({ shopId, items }, options = {}) => {
  const response = await api.post("/orders/calculate-checkout", { shopId, items }, options);
  return response.data;
};

// Customer: Place an online order (automatically attaches Idempotency-Key against double-submit)
export const createOnlineOrder = async ({ shopId, items }, idempotencyKey = null) => {
  const key = idempotencyKey || generateIdempotencyKey("online-order");
  const response = await api.post(
    "/orders/online",
    { shopId, items },
    { headers: { "Idempotency-Key": key } }
  );
  return response.data;
};

// Customer: Submit UPI UTR / reference after payment
export const submitCustomerPayment = async (orderId, { providerTransactionId }, idempotencyKey = null) => {
  const key = idempotencyKey || generateIdempotencyKey(`submit-utr-${orderId}`);
  const response = await api.post(
    `/orders/${orderId}/submit-payment`,
    { providerTransactionId },
    { headers: { "Idempotency-Key": key } }
  );
  return response.data;
};

// Vendor: Verify payment manually and generate unique Pickup ID
export const verifyPayment = async (orderId, payload = {}, idempotencyKey = null) => {
  const key = idempotencyKey || generateIdempotencyKey(`verify-${orderId}`);
  const response = await api.post(
    `/orders/${orderId}/verify-payment`,
    payload,
    { headers: { "Idempotency-Key": key } }
  );
  return response.data;
};

// Vendor: Reject unverified order and restore inventory stock
export const rejectPayment = async (orderId, idempotencyKey = null) => {
  const key = idempotencyKey || generateIdempotencyKey(`reject-${orderId}`);
  const response = await api.post(
    `/orders/${orderId}/reject-payment`,
    {},
    { headers: { "Idempotency-Key": key } }
  );
  return response.data;
};

// Customer: Get placed orders history & active pickups (paginated)
export const getCustomerOrders = async (params = {}, options = {}) => {
  const response = await api.get("/orders/customer/my-orders", { params, ...options });
  return response.data;
};

// Vendor: Create a walk-in counter sale order (POS) with idempotency protection
export const createWalkInOrder = async (
  { items, paymentMethod, providerTransactionId },
  idempotencyKey = null
) => {
  const key = idempotencyKey || generateIdempotencyKey("walkin-order");
  const response = await api.post(
    "/orders/walk-in",
    { items, paymentMethod, ...(providerTransactionId ? { providerTransactionId } : {}) },
    { headers: { "Idempotency-Key": key } }
  );
  return response.data;
};

// Vendor: Mark order as completed after matching customer pickup ID
export const markOrderCompleted = async (orderId) => {
  const response = await api.patch(`/orders/${orderId}/complete`);
  return response.data;
};

// Vendor: Get shop incoming orders and sales history (paginated + AbortSignal)
export const getVendorOrders = async (params = {}, options = {}) => {
  const response = await api.get("/orders/vendor/orders", { params, timeout: 8000, ...options });
  return response.data;
};

// Shared: Fetch printable bill details for an order
export const getOrderBill = async (orderId, options = {}) => {
  const response = await api.get(`/orders/${orderId}/bill`, options);
  return response.data;
};

export { generateIdempotencyKey };
