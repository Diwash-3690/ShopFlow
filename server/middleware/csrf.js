const crypto = require("crypto");
const { COOKIE_NAMES } = require("../utils/cookies");
const { getEnv } = require("../config/env");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const PUBLIC_CSRF_EXEMPT_PATHS = new Set([
  "/api/auth/vendor/login",
  "/api/auth/vendor/register",
  "/api/auth/vendor/send-otp",
  "/api/auth/vendor/verify-otp",
  "/api/auth/vendor/reset-password",
  "/api/auth/vendor/send-mobile-verify-otp",
  "/api/auth/vendor/verify-mobile-verify-otp",
  "/api/auth/customer/login",
  "/api/auth/customer/register",
  "/api/auth/customer/send-otp",
  "/api/auth/customer/verify-otp",
  "/api/auth/customer/reset-password",
  "/api/auth/customer/send-mobile-verify-otp",
  "/api/auth/customer/verify-mobile-verify-otp",
  "/api/admin/login",
  "/api/orders/calculate-checkout",
]);

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Double-submit cookie CSRF + Origin validation middleware.
 * Applies strictly to cookie-authenticated state-changing requests.
 * Non-browser Bearer-header API clients without auth cookies bypass CSRF cleanly.
 */
function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const pathOnly = (req.originalUrl || req.url || "").split("?")[0].replace(/\/+$/, "");
  if (PUBLIC_CSRF_EXEMPT_PATHS.has(pathOnly)) return next();

  const hasAuthCookie = Boolean(
    req.cookies?.[COOKIE_NAMES.ACCESS] ||
      req.cookies?.[COOKIE_NAMES.REFRESH] ||
      req.cookies?.[COOKIE_NAMES.ADMIN_ACCESS] ||
      req.cookies?.[COOKIE_NAMES.ADMIN_REFRESH]
  );

  // If no auth cookie is attached (e.g. Bearer token CLI/mobile client), CSRF does not apply
  if (!hasAuthCookie) return next();

  // Origin check when browser provides Origin header
  const origin = req.headers.origin;
  if (origin) {
    const env = getEnv();
    const isAllowed =
      env.allowedOrigins.includes(origin) ||
      origin.endsWith(".vercel.app") ||
      (!env.isProd && /^https?:\/\/localhost(:\d+)?$/.test(origin));
    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        code: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin state-changing request rejected",
      });
    }
  }

  // Requests explicitly presenting an Authorization: Bearer header cannot be forged via cross-site forms/CSRF
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ") && authHeader.slice(7).trim()) {
    return next();
  }

  const cookieToken = req.cookies?.[COOKIE_NAMES.CSRF];
  const headerToken = req.headers["x-csrf-token"];

  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return res.status(403).json({
      success: false,
      code: "CSRF_TOKEN_INVALID",
      message: "Missing or invalid CSRF token. Please refresh the page and try again.",
    });
  }

  return next();
}

module.exports = {
  csrfProtection,
};
