const { verifyRefreshToken, signAccessToken, signRefreshToken, parseDurationToSeconds, verifyAccessToken } = require("../utils/jwt");
const { COOKIE_NAMES, issueAuthCookies, clearAuthCookies, ensureCsrfCookie } = require("../utils/cookies");
const { consumeRefreshToken, storeRefreshToken, revokeAccessToken, revokeRefreshFamily } = require("../services/tokenStore");
const { getEnv } = require("../config/env");
const prisma = require("../config/prisma");

const getCsrfToken = (req, res) => {
  const csrfToken = ensureCsrfCookie(req, res);
  return res.status(200).json({ success: true, csrfToken });
};

/**
 * Stateless rotating refresh token endpoint.
 * Detects refresh-token reuse attacks and revokes the entire token family!
 */
const refreshSession = async (req, res) => {
  const env = getEnv();
  const rawRefresh = req.cookies?.[COOKIE_NAMES.REFRESH] || req.body?.refreshToken;
  if (!rawRefresh) {
    return res.status(401).json({ success: false, code: "REFRESH_MISSING", message: "Refresh token missing" });
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefresh);
  } catch {
    clearAuthCookies(res);
    return res.status(401).json({ success: false, code: "REFRESH_INVALID", message: "Invalid or expired refresh token" });
  }

  const check = await consumeRefreshToken(rawRefresh);
  if (!check.valid) {
    clearAuthCookies(res);
    return res.status(401).json({
      success: false,
      code: check.reason === "REUSED" ? "TOKEN_REUSE_DETECTED" : "REFRESH_REVOKED",
      message: "Session expired or revoked. Please sign in again.",
    });
  }

  if (decoded.role === "VENDOR") {
    const vendor = await prisma.vendor.findUnique({ where: { id: decoded.id }, select: { id: true, isActive: true } });
    if (!vendor || !vendor.isActive) {
      clearAuthCookies(res);
      return res.status(401).json({ success: false, message: "Account inactive or not found" });
    }
  } else if (decoded.role === "CUSTOMER") {
    const customer = await prisma.customer.findUnique({ where: { id: decoded.id }, select: { id: true } });
    if (!customer) {
      clearAuthCookies(res);
      return res.status(401).json({ success: false, message: "Account not found" });
    }
  } else {
    clearAuthCookies(res);
    return res.status(401).json({ success: false, message: "Unsupported role for refresh" });
  }

  const { token: accessToken } = signAccessToken({ id: decoded.id, role: decoded.role });
  const { token: nextRefresh, familyId } = signRefreshToken({
    id: decoded.id,
    role: decoded.role,
    familyId: decoded.fid,
  });
  const ttlSeconds = parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN, 30 * 86400);
  await storeRefreshToken({ token: nextRefresh, familyId, userId: decoded.id, role: decoded.role, ttlSeconds });

  const csrfToken = issueAuthCookies(res, { accessToken, refreshToken: nextRefresh, role: decoded.role });
  return res.status(200).json({
    success: true,
    token: accessToken,
    csrfToken,
    role: decoded.role,
  });
};

const logoutSession = async (req, res) => {
  const env = getEnv();
  const accessToken = req.cookies?.[COOKIE_NAMES.ACCESS] || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (accessToken) {
    try {
      const decoded = verifyAccessToken(accessToken);
      if (decoded?.jti) {
        await revokeAccessToken(decoded.jti, parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN, 900));
      }
    } catch {
      // already expired/invalid
    }
  }
  const rawRefresh = req.cookies?.[COOKIE_NAMES.REFRESH];
  if (rawRefresh) {
    try {
      const decoded = verifyRefreshToken(rawRefresh);
      if (decoded?.fid) await revokeRefreshFamily(decoded.fid);
    } catch {
      // ignore
    }
  }
  clearAuthCookies(res);
  return res.status(200).json({ success: true, message: "Signed out successfully" });
};

const logoutAdminSession = async (req, res) => {
  const env = getEnv();
  const accessToken = req.cookies?.[COOKIE_NAMES.ADMIN_ACCESS] || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (accessToken) {
    try {
      const decoded = verifyAccessToken(accessToken);
      if (decoded?.jti) {
        await revokeAccessToken(decoded.jti, parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN, 900));
      }
    } catch {
      // ignore
    }
  }
  clearAuthCookies(res, { adminOnly: true });
  return res.status(200).json({ success: true, message: "Admin signed out successfully" });
};

module.exports = {
  getCsrfToken,
  refreshSession,
  logoutSession,
  logoutAdminSession,
};
