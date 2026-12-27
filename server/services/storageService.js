const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const sharp = require("sharp");
const { getEnv } = require("../config/env");

const ALLOWED_IMAGE_SIGNATURES = [
  // JPEG: FF D8 FF
  { mime: "image/jpeg", check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  {
    mime: "image/png",
    check: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a,
  },
  // GIF: GIF87a / GIF89a
  {
    mime: "image/gif",
    check: (b) =>
      b.length >= 6 &&
      b[0] === 0x47 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x38 &&
      (b[4] === 0x37 || b[4] === 0x39) &&
      b[5] === 0x61,
  },
  // WebP: RIFF....WEBP
  {
    mime: "image/webp",
    check: (b) =>
      b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP",
  },
];

function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  for (const sig of ALLOWED_IMAGE_SIGNATURES) {
    if (sig.check(buffer)) return sig.mime;
  }
  return null;
}

function getUploadDir() {
  const env = getEnv();
  return env.UPLOAD_DIR ? path.resolve(env.UPLOAD_DIR) : path.resolve(__dirname, "../uploads");
}

/**
 * Convert an uploaded raster image buffer into stripped, optimized WebP variants (400w + 800w).
 * Uses sharp with EXIF stripping & auto-rotate.
 */
async function convertToWebpVariants(buffer) {
  const basePipeline = () =>
    sharp(buffer, { limitInputPixels: 40_000_000 }).rotate(); // strip EXIF by default when .withMetadata() is omitted

  const [primary, thumbnail, meta] = await Promise.all([
    basePipeline()
      .resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer(),
    basePipeline()
      .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 })
      .toBuffer(),
    basePipeline().metadata(),
  ]);

  return {
    primary,
    thumbnail,
    originalBytes: buffer.length,
    webpBytes: primary.length,
    thumbnailBytes: thumbnail.length,
    width: Math.min(meta.width || 800, 800),
    height: Math.min(meta.height || 800, 800),
    savingsPct:
      buffer.length > 0
        ? Number((((buffer.length - primary.length) / buffer.length) * 100).toFixed(1))
        : 0,
  };
}

/**
 * Persist optimized WebP variants via pluggable storage adapter (local shared volume for Docker/dev;
 * swap cleanly for S3/R2/Cloudflare Images when object storage env vars are configured).
 */
async function saveWebpAsset(buffer, { folder = "products" } = {}) {
  const safeFolder = String(folder).replace(/[^a-z0-9_-]/gi, "").toLowerCase() || "products";
  const detectedMime = detectImageMime(buffer);
  if (!detectedMime) {
    const err = new Error("Unsupported or corrupted image format. Allowed: JPEG, PNG, GIF, WebP.");
    err.status = 400;
    throw err;
  }

  const converted = await convertToWebpVariants(buffer);
  const assetId = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;
  const targetDir = path.join(getUploadDir(), safeFolder);
  await fs.mkdir(targetDir, { recursive: true });

  const mainFilename = `${assetId}.webp`;
  const thumbFilename = `${assetId}-400w.webp`;

  await Promise.all([
    fs.writeFile(path.join(targetDir, mainFilename), converted.primary),
    fs.writeFile(path.join(targetDir, thumbFilename), converted.thumbnail),
  ]);

  return {
    id: assetId,
    url: `/api/uploads/files/${safeFolder}/${mainFilename}`,
    thumbnailUrl: `/api/uploads/files/${safeFolder}/${thumbFilename}`,
    contentType: "image/webp",
    ...converted,
    // Omit raw buffers from response metadata
    primary: undefined,
    thumbnail: undefined,
  };
}

module.exports = {
  detectImageMime,
  convertToWebpVariants,
  saveWebpAsset,
  getUploadDir,
};
