const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const { logoutAdminSession } = require("../controllers/sessionController");
const { protectAdmin } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbac");
const { authLimiter } = require("../middleware/rateLimiter");
const { validate, schemas } = require("../middleware/validate");

// Public admin authentication (strictly rate-limited)
router.post("/login", authLimiter, validate({ body: schemas.loginBody }), adminController.adminLogin);
router.post("/logout", logoutAdminSession);

// Protected Admin-only endpoints with granular RBAC
router.get("/stats", protectAdmin, requirePermission("admin:stats"), adminController.getAdminStats);
router.get("/metrics", protectAdmin, requirePermission("admin:metrics"), adminController.getAdminMetrics);
router.get("/ops", protectAdmin, requirePermission("admin:ops"), adminController.getAdminOps);
router.get("/reports", protectAdmin, requirePermission("admin:reports"), validate({ query: schemas.adminListQuery }), adminController.getAdminReports);
router.patch("/reports/:id", protectAdmin, requirePermission("admin:reports"), validate({ params: schemas.idParam }), adminController.updateReportStatus);
router.get("/shops", protectAdmin, requirePermission("admin:moderate_shops"), validate({ query: schemas.adminListQuery }), adminController.getAdminShops);
router.patch("/shops/:shopId/toggle-status", protectAdmin, requirePermission("admin:moderate_shops"), validate({ params: schemas.shopIdParam }), adminController.toggleShopStatus);
router.get("/customers", protectAdmin, requirePermission("admin:moderate_customers"), validate({ query: schemas.adminListQuery }), adminController.getAdminCustomers);
router.patch("/customers/:customerId/toggle-status", protectAdmin, requirePermission("admin:moderate_customers"), validate({ params: schemas.customerIdParam }), adminController.toggleCustomerStatus);
router.put("/password", protectAdmin, requirePermission("admin:password"), authLimiter, adminController.updateAdminPassword);

module.exports = router;
