const express = require("express");
const router = express.Router();

const {
  createShop,
  getMyShop,
  updateMyShop,
  deleteMyShop,
  getPublicShopById,
  searchNearbyShops,
  reverseGeocodeLocation,
} = require("../controllers/shopController");

const { protectVendor } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbac");
const { searchLimiter, mutationLimiter } = require("../middleware/rateLimiter");
const { requestTimeout } = require("../middleware/timeout");
const { validate, schemas } = require("../middleware/validate");
const { getEnv } = require("../config/env");

const env = getEnv();

// Public Customer Shop Discovery Routes
router.get(
  "/search",
  searchLimiter,
  requestTimeout(env.SEARCH_TIMEOUT_MS),
  validate({ query: schemas.shopSearchQuery }),
  searchNearbyShops
);
router.get(
  "/reverse-geocode",
  searchLimiter,
  requestTimeout(env.SEARCH_TIMEOUT_MS),
  validate({ query: schemas.reverseGeocodeQuery }),
  reverseGeocodeLocation
);
router.get(
  "/public/:shopId",
  searchLimiter,
  validate({ params: schemas.shopIdParam }),
  getPublicShopById
);

// Protected Vendor Shop Management Routes
router.post("/", protectVendor, requirePermission("shop:manage"), mutationLimiter, createShop);
router.get("/me", protectVendor, requirePermission("shop:manage"), getMyShop);
router.put("/me", protectVendor, requirePermission("shop:manage"), mutationLimiter, updateMyShop);
router.delete("/me", protectVendor, requirePermission("shop:manage"), mutationLimiter, deleteMyShop);

module.exports = router;
