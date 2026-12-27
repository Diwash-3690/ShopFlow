const express = require("express");
const router = express.Router();

const {
  getNotifications,
  markAsRead,
  markAllAsRead,
} = require("../controllers/notificationController");

const { protectVendor } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbac");

router.get("/", protectVendor, requirePermission("notification:manage"), getNotifications);
router.patch("/read-all", protectVendor, requirePermission("notification:manage"), markAllAsRead);
router.patch("/:id/read", protectVendor, requirePermission("notification:manage"), markAsRead);

module.exports = router;
