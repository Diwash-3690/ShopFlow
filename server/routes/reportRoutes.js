const express = require("express");
const router = express.Router();
const reportController = require("../controllers/reportController");
const { protectAny } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbac");
const { mutationLimiter } = require("../middleware/rateLimiter");
const { idempotency } = require("../middleware/idempotency");

router.post("/", protectAny, requirePermission("report:create"), mutationLimiter, idempotency(), reportController.createReport);
router.get("/my", protectAny, requirePermission("report:read_own"), reportController.getMyReports);

module.exports = router;
