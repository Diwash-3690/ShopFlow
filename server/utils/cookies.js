const crypto = require("crypto");
const { getEnv } = require("../config/env");
const { parseDurationToSeconds } = require("./jwt");

const COOKIE_NAMES = {
  ACCESS: "shopflow_access",
  REFRESH: "shopflow_refresh",
  ADMIN_ACCESS: "shopflow_admin_access",
  ADMIN_REFRESH: "shopflow_admin_refresh",
  CSRF: "shopflow_csrf",
};

function getBaseCookieOptions() {
  const env = getEnv();
  const opts = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
  };
  if (env.COOKIE_DOMAIN) {
    opts.domain = env.COOKIE_DOMAIN;
  }
  return opts;
}

function getCsrfCookieOptions() {
  const env = getEnv();
  const opts = {
    httpOnly: false, // Readable by frontend JS to echo in X-CSRF-Token header (double-submit pattern)
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
  };
  if (env.COOKIE_DOMAIN) {
    opts.domain = env.COOKIE_DOMAIN;
  }
  return opts;
}

function generateCsrfToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function issueAuthCookies(res, { accessToken, refreshToken, role }) {
  const env = getEnv();
  const base = getBaseCookieOptions();
  const accessMaxAgeMs = parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN, 900) * 1000;
  const refreshMaxAgeMs = parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN, 30 * 86400) * 1000;

  if (role === "ADMIN") {
    res.cookie(COOKIE_NAMES.ADMIN_ACCESS, accessToken, {
      ...base,
      maxAge: accessMaxAgeMs,
    });
    if (refreshToken) {
      res.cookie(COOKIE_NAMES.ADMIN_REFRESH, refreshToken, {
        ...base,
        path: "/api",
        maxAge: Math.min(refreshMaxAgeMs, 7 * 86400 * 1000),
      });
    }
  } else {
    res.cookie(COOKIE_NAMES.ACCESS, accessToken, {
      ...base,
      maxAge: accessMaxAgeMs,
    });
    if (refreshToken) {
      res.cookie(COOKIE_NAMES.REFRESH, refreshToken, {
        ...base,
        path: "/api/auth",
        maxAge: refreshMaxAgeMs,
      });
    }
  }

  const csrfToken = generateCsrfToken();
  res.cookie(COOKIE_NAMES.CSRF, csrfToken, {
    ...getCsrfCookieOptions(),
    maxAge: refreshMaxAgeMs,
  });

  return csrfToken;
}

function ensureCsrfCookie(req, res) {
  const existing = req.cookies?.[COOKIE_NAMES.CSRF];
  if (existing && existing.length >= 32) {
    return existing;
  }
  const token = generateCsrfToken();
  res.cookie(COOKIE_NAMES.CSRF, token, {
    ...getCsrfCookieOptions(),
    maxAge: 30 * 86400 * 1000,
  });
  return token;
}

function clearAuthCookies(res, { adminOnly = false } = {}) {
  const base = getBaseCookieOptions();
  if (adminOnly) {
    res.clearCookie(COOKIE_NAMES.ADMIN_ACCESS, base);
    res.clearCookie(COOKIE_NAMES.ADMIN_REFRESH, { ...base, path: "/api" });
    return;
  }
  res.clearCookie(COOKIE_NAMES.ACCESS, base);
  res.clearCookie(COOKIE_NAMES.REFRESH, { ...base, path: "/api/auth" });
  res.clearCookie(COOKIE_NAMES.CSRF, getCsrfCookieOptions());
}

module.exports = {
  COOKIE_NAMES,
  getBaseCookieOptions,
  getCsrfCookieOptions,
  generateCsrfToken,
  issueAuthCookies,
  ensureCsrfCookie,
  clearAuthCookies,
};
