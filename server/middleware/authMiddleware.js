const prisma = require("../config/prisma");
const { verifyAccessToken } = require("../utils/jwt");
const { COOKIE_NAMES } = require("../utils/cookies");
const { isAccessTokenRevoked } = require("../services/tokenStore");

/**
 * Extract bearer token from Authorization header OR hardened HttpOnly cookie.
 */
function extractToken(req, { admin = false } = {}) {
  const cookieName = admin ? COOKIE_NAMES.ADMIN_ACCESS : COOKIE_NAMES.ACCESS;
  if (req.cookies?.[cookieName]) {
    return { token: req.cookies[cookieName], source: "cookie" };
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: "bearer" };
  }
  return { token: null, source: null };
}

/**
 * Strictly validate JWT and reject revoked tokens or role-less tokens.
 * Prefers HttpOnly cookie, falling back to Authorization: Bearer if cookie is missing,
 * expired, or belongs to a stale session.
 */
async function decodeAndValidateToken(req, { admin = false } = {}) {
  const cookieName = admin ? COOKIE_NAMES.ADMIN_ACCESS : COOKIE_NAMES.ACCESS;
  const cookieToken = req.cookies?.[cookieName] || null;
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === "string" && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim() || null
      : null;

  const candidates = [];
  if (cookieToken) candidates.push({ token: cookieToken, source: "cookie" });
  if (bearerToken && bearerToken !== cookieToken) candidates.push({ token: bearerToken, source: "bearer" });

  if (candidates.length === 0) {
    return {
      errorStatus: 401,
      message: admin ? "Not authorized, admin token missing" : "Not authorized, token missing",
    };
  }

  let lastError = admin ? "Invalid or expired admin token" : "Invalid or expired token";
  for (const candidate of candidates) {
    try {
      const decoded = verifyAccessToken(candidate.token);
      if (!decoded || !decoded.id || !decoded.role) {
        lastError = "Malformed token: missing subject or role claim";
        continue;
      }
      if (decoded.jti && (await isAccessTokenRevoked(decoded.jti))) {
        lastError = "Session has been revoked. Please sign in again.";
        continue;
      }
      return { decoded, token: candidate.token, source: candidate.source };
    } catch {
      lastError = admin ? "Invalid or expired admin token" : "Invalid or expired token";
    }
  }

  return { errorStatus: 401, message: lastError };
}

/**
 * Middleware to protect Vendor-only routes.
 * Decodes JWT (cookie or Bearer), strictly requires role === 'VENDOR', loads active vendor & shop.
 */
const protectVendor = async (req, res, next) => {
  try {
    const result = await decodeAndValidateToken(req);
    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ success: false, message: result.message });
    }
    const { decoded, source } = result;

    if (decoded.role !== "VENDOR") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ROLE",
        message: "Access forbidden: Vendor credentials required",
      });
    }

    const vendor = await prisma.vendor.findUnique({
      where: { id: decoded.id },
      include: { shop: true },
    });

    if (!vendor || !vendor.isActive) {
      return res.status(401).json({
        success: false,
        message: "Vendor account not found or deactivated",
      });
    }

    req.vendor = vendor;
    req.shop = vendor.shop;
    req.auth = { id: vendor.id, role: "VENDOR", jti: decoded.jti, source };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

/**
 * Middleware to protect Customer-only routes.
 * Decodes JWT (cookie or Bearer), strictly requires role === 'CUSTOMER', loads customer.
 * Note: Suspended customers are flagged on req.customer.isActive === false;
 * mutating routes add `requireActiveCustomer` while `/me` lets the UI render the suspension notice.
 */
const protectCustomer = async (req, res, next) => {
  try {
    const result = await decodeAndValidateToken(req);
    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ success: false, message: result.message });
    }
    const { decoded, source } = result;

    if (decoded.role !== "CUSTOMER") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ROLE",
        message: "Access forbidden: Customer credentials required",
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: decoded.id },
    });

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: "Customer account not found",
      });
    }

    req.customer = customer;
    req.auth = { id: customer.id, role: "CUSTOMER", jti: decoded.jti, source };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

/**
 * Middleware allowing either authenticated Vendor or Customer (never Admin or role-less tokens).
 */
const protectAny = async (req, res, next) => {
  try {
    const result = await decodeAndValidateToken(req);
    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ success: false, message: result.message });
    }
    const { decoded, source } = result;

    if (decoded.role === "VENDOR") {
      const vendor = await prisma.vendor.findUnique({
        where: { id: decoded.id },
        include: { shop: true },
      });

      if (vendor && vendor.isActive) {
        req.vendor = vendor;
        req.shop = vendor.shop;
        req.auth = { id: vendor.id, role: "VENDOR", jti: decoded.jti, source };
        return next();
      }
    } else if (decoded.role === "CUSTOMER") {
      const customer = await prisma.customer.findUnique({
        where: { id: decoded.id },
      });

      if (customer) {
        req.customer = customer;
        req.auth = { id: customer.id, role: "CUSTOMER", jti: decoded.jti, source };
        return next();
      }
    }

    return res.status(401).json({
      success: false,
      message: "Account not found or unauthorized",
    });
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

/**
 * Middleware to protect Admin-only routes.
 * Validates HttpOnly admin cookie OR Bearer token, strictly checks ADMIN/SUPER_ADMIN role,
 * and confirms the admin record still exists in PostgreSQL.
 */
const protectAdmin = async (req, res, next) => {
  try {
    let result = await decodeAndValidateToken(req, { admin: true });
    // Also tolerate standard Bearer header if sent by automated scripts
    if (result.errorStatus && req.headers.authorization?.startsWith("Bearer ")) {
      result = await decodeAndValidateToken(req, { admin: false });
    }
    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ success: false, message: result.message });
    }
    const { decoded, source } = result;

    if (decoded.role !== "ADMIN" && decoded.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ROLE",
        message: "Access forbidden: Administrator privileges required",
      });
    }

    const admin = await prisma.admin.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, username: true, name: true, role: true },
    });

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: "Administrator account no longer exists",
      });
    }

    req.admin = admin;
    req.auth = { id: admin.id, role: admin.role, jti: decoded.jti, source };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired admin token",
    });
  }
};

module.exports = protectVendor;
module.exports.protect = protectVendor;
module.exports.protectVendor = protectVendor;
module.exports.protectCustomer = protectCustomer;
module.exports.protectAny = protectAny;
module.exports.protectAdmin = protectAdmin;
module.exports.extractToken = extractToken;
