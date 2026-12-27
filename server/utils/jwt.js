const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { getEnv } = require("../config/env");

function signAccessToken({ id, role, email, username }) {
  const env = getEnv();
  const jti = crypto.randomUUID();
  const payload = { id, role, typ: "access", jti };
  if (email) payload.email = email;
  if (username) payload.username = username;

  const token = jwt.sign(payload, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  return { token, jti };
}

function signRefreshToken({ id, role, email, username, familyId }) {
  const env = getEnv();
  const jti = crypto.randomUUID();
  const fid = familyId || crypto.randomUUID();
  const payload = { id, role, typ: "refresh", jti, fid };
  if (email) payload.email = email;
  if (username) payload.username = username;

  const token = jwt.sign(payload, env.jwtRefreshSecret, {
    algorithm: "HS256",
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    issuer: env.JWT_ISSUER,
    audience: `${env.JWT_AUDIENCE}:refresh`,
  });

  return { token, jti, familyId: fid };
}

function verifyAccessToken(token) {
  const env = getEnv();
  try {
    const decoded = jwt.verify(token, env.jwtSecret, {
      algorithms: ["HS256"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (decoded.typ && decoded.typ !== "access") {
      throw new Error("Invalid token type");
    }
    return decoded;
  } catch (err) {
    // Allow backwards-compatible transition for previously issued HS256 tokens signed with same secret
    // that did not yet carry issuer/audience claims, ONLY if they explicitly carry a valid role.
    if (
      err.name === "JsonWebTokenError" &&
      (err.message.includes("jwt issuer invalid") || err.message.includes("jwt audience invalid"))
    ) {
      throw err;
    }
    const legacyDecoded = jwt.verify(token, env.jwtSecret, {
      algorithms: ["HS256"],
    });
    if (
      legacyDecoded &&
      !legacyDecoded.iss &&
      !legacyDecoded.aud &&
      ["CUSTOMER", "VENDOR", "ADMIN"].includes(legacyDecoded.role)
    ) {
      return legacyDecoded;
    }
    throw err;
  }
}

function verifyRefreshToken(token) {
  const env = getEnv();
  const decoded = jwt.verify(token, env.jwtRefreshSecret, {
    algorithms: ["HS256"],
    issuer: env.JWT_ISSUER,
    audience: `${env.JWT_AUDIENCE}:refresh`,
  });
  if (decoded.typ !== "refresh") {
    throw new Error("Invalid refresh token type");
  }
  return decoded;
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function parseDurationToSeconds(duration, fallbackSeconds) {
  if (typeof duration === "number" && Number.isFinite(duration)) return duration;
  const match = /^(\d+)([smhd])$/.exec(String(duration || "").trim());
  if (!match) return fallbackSeconds;
  const value = Number(match[1]);
  const unit = match[2];
  if (unit === "s") return value;
  if (unit === "m") return value * 60;
  if (unit === "h") return value * 3600;
  if (unit === "d") return value * 86400;
  return fallbackSeconds;
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  parseDurationToSeconds,
};
