const express = require("express");
const router = express.Router();

const {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  updateProductStock,
  deleteProduct,
  getPublicShopProducts,
} = require("../controllers/productController");

const { protectVendor } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbac");
const { searchLimiter, mutationLimiter } = require("../middleware/rateLimiter");
const { validate, schemas } = require("../middleware/validate");

// Public Customer Shop Catalog Route
router.get(
  "/public/shop/:shopId",
  searchLimiter,
  validate({ params: schemas.shopIdParam, query: schemas.publicProductQuery }),
  getPublicShopProducts
);

// Protected Vendor Product Routes
router.post("/", protectVendor, requirePermission("product:manage"), mutationLimiter, createProduct);
router.get("/", protectVendor, requirePermission("product:manage"), validate({ query: schemas.productQuery }), getProducts);
router.get("/:id", protectVendor, requirePermission("product:manage"), validate({ params: schemas.idParam }), getProductById);
router.put("/:id", protectVendor, requirePermission("product:manage"), mutationLimiter, validate({ params: schemas.idParam }), updateProduct);
router.patch("/:id/stock", protectVendor, requirePermission("product:manage"), mutationLimiter, validate({ params: schemas.idParam }), updateProductStock);
router.delete("/:id", protectVendor, requirePermission("product:manage"), mutationLimiter, validate({ params: schemas.idParam }), deleteProduct);

module.exports = router;
