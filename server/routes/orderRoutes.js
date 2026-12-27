const express = require("express");
const router = express.Router();
const {
  calculateCheckout,
  createOnlineOrder,
  submitCustomerPayment,
  verifyAndConfirmPayment,
  rejectPaymentAndRestoreStock,
  createWalkInOrder,
  markOrderCompleted,
  getVendorOrders,
  getCustomerOrders,
  getOrderBill,
} = require("../controllers/orderController");
const {
  protectCustomer,
  protectVendor,
  protectAny,
} = require("../middleware/authMiddleware");
const {
  requirePermission,
  requireActiveCustomer,
  requireActiveShop,
} = require("../middleware/rbac");
const { mutationLimiter } = require("../middleware/rateLimiter");
const { idempotency } = require("../middleware/idempotency");
const { validate, schemas } = require("../middleware/validate");

// Public checkout calculation
router.post(
  "/calculate-checkout",
  validate({ body: schemas.calculateCheckoutBody }),
  calculateCheckout
);

// Customer routes
router.post(
  "/online",
  protectCustomer,
  requireActiveCustomer,
  requirePermission("order:create_online"),
  mutationLimiter,
  validate({ body: schemas.createOnlineOrderBody }),
  idempotency(),
  createOnlineOrder
);

router.post(
  "/:orderId/submit-payment",
  protectCustomer,
  requireActiveCustomer,
  requirePermission("order:submit_payment"),
  mutationLimiter,
  validate({ params: schemas.orderIdParam, body: schemas.submitPaymentBody }),
  idempotency(),
  submitCustomerPayment
);

router.get(
  "/customer/my-orders",
  protectCustomer,
  requirePermission("order:read_own"),
  getCustomerOrders
);

// Shared bill route (strictly authorized to owning vendor OR owning customer inside controller)
router.get(
  "/:orderId/bill",
  protectAny,
  validate({ params: schemas.orderIdParam }),
  getOrderBill
);

// CRITICAL RBAC FIX: Manual UPI payment verification is STRICTLY vendor-only (never protectAny!)
router.post(
  "/:orderId/verify-payment",
  protectVendor,
  requireActiveShop,
  requirePermission("order:verify_payment"),
  mutationLimiter,
  validate({ params: schemas.orderIdParam, body: schemas.verifyPaymentBody }),
  idempotency(),
  verifyAndConfirmPayment
);

// Vendor-only routes
router.post(
  "/:orderId/reject-payment",
  protectVendor,
  requireActiveShop,
  requirePermission("order:reject_payment"),
  mutationLimiter,
  validate({ params: schemas.orderIdParam }),
  idempotency(),
  rejectPaymentAndRestoreStock
);

router.post(
  "/walk-in",
  protectVendor,
  requireActiveShop,
  requirePermission("order:create_walkin"),
  mutationLimiter,
  validate({ body: schemas.createWalkInOrderBody }),
  idempotency(),
  createWalkInOrder
);

router.patch(
  "/:orderId/complete",
  protectVendor,
  requireActiveShop,
  requirePermission("order:complete"),
  mutationLimiter,
  validate({ params: schemas.orderIdParam }),
  markOrderCompleted
);

router.get(
  "/vendor/orders",
  protectVendor,
  requirePermission("order:read_shop"),
  validate({ query: schemas.vendorOrderQuery }),
  getVendorOrders
);

module.exports = router;
