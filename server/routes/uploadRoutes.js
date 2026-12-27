const path = require("path");
const fs = require("fs");
const express = require("express");
const multer = require("multer");
const { protectVendor } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbac");
const { uploadLimiter } = require("../middleware/rateLimiter");
const { requestTimeout } = require("../middleware/timeout");
const { saveWebpAsset, getUploadDir } = require("../services/storageService");
const { getEnv } = require("../config/env");
const { getChildLogger } = require("../utils/logger");

const router = express.Router();
const log = getChildLogger("uploads");
const env = getEnv();

const upload = multer({
  storage: multer.memoryStorage(), // stateless memory buffer — converted to WebP immediately
  limits: {
    fileSize: env.MAX_IMAGE_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter(req, file, cb) {
    if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.mimetype)) {
      const err = new Error("Only JPEG, PNG, GIF, or WebP images are allowed.");
      err.status = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

const SAFE_SEGMENT = /^[a-z0-9_-]+$/i;
const SAFE_FILENAME = /^[0-9]+-[a-f0-9]+(?:-400w)?\.webp$/i;

// POST /api/uploads/image — converts uploaded photo to stripped WebP variants (400w + 800w)
router.post(
  "/image",
  protectVendor,
  requirePermission("media:upload"),
  uploadLimiter,
  requestTimeout(env.UPLOAD_TIMEOUT_MS),
  (req, res, next) => {
    upload.single("image")(req, res, (err) => {
      if (err) {
        return res.status(err.status || 400).json({
          success: false,
          code: "UPLOAD_ERROR",
          message: err.code === "LIMIT_FILE_SIZE" ? "Image exceeds 5 MB limit." : err.message,
        });
      }
      return next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file?.buffer) {
        return res.status(400).json({
          success: false,
          message: "Please attach an image file under the 'image' field.",
        });
      }
      const folder = req.body?.folder === "shops" ? "shops" : "products";
      const asset = await saveWebpAsset(req.file.buffer, { folder });
      log.info(
        {
          vendorId: req.vendor.id,
          folder,
          originalBytes: asset.originalBytes,
          webpBytes: asset.webpBytes,
          savingsPct: asset.savingsPct,
        },
        "Optimized uploaded image to WebP"
      );

      return res.status(201).json({
        success: true,
        message: `Image optimized to WebP (${asset.savingsPct}% smaller).`,
        asset: {
          id: asset.id,
          url: asset.url,
          thumbnailUrl: asset.thumbnailUrl,
          contentType: asset.contentType,
          width: asset.width,
          height: asset.height,
          originalBytes: asset.originalBytes,
          webpBytes: asset.webpBytes,
          thumbnailBytes: asset.thumbnailBytes,
          savingsPct: asset.savingsPct,
        },
      });
    } catch (error) {
      log.warn({ err: error.message }, "WebP upload conversion failed");
      return res.status(error.status || 500).json({
        success: false,
        message: error.message || "Failed to process image upload",
      });
    }
  }
);

// GET /api/uploads/files/:folder/:filename — immutable WebP serving with path-traversal protection
router.get("/files/:folder/:filename", (req, res) => {
  const { folder, filename } = req.params;
  if (!SAFE_SEGMENT.test(folder) || !SAFE_FILENAME.test(filename)) {
    return res.status(400).json({ success: false, message: "Invalid asset path" });
  }

  const baseDir = path.resolve(getUploadDir());
  const fullPath = path.resolve(baseDir, folder, filename);
  if (!fullPath.startsWith(`${baseDir}${path.sep}`)) {
    return res.status(403).json({ success: false, message: "Access denied" });
  }
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ success: false, message: "Image not found" });
  }

  res.setHeader("Content-Type", "image/webp");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.sendFile(fullPath);
});

module.exports = router;
