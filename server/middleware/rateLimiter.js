const crypto = require("crypto");
const { getRedisClient, isRedisReady } = require("../config/redis");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("rate-limiter");

// Atomic Redis sliding-window Lua script (ZSET based)
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local max_req = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)

if count >= max_req then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local reset_ms = window
  if oldest[2] then
    reset_ms = math.max(1000, (tonumber(oldest[2]) + window) - now)
  end
  return {0, 0, math.ceil(reset_ms / 1000)}
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
local remaining = math.max(0, max_req - count - 1)
return {1, remaining, math.ceil(window / 1000)}
`;

const MAX_LOCAL_KEYS = 10_000;

/**
 * Distributed sliding-window rate limiter backed by Redis (atomic Lua script)
 * with bounded in-memory sliding-window fallback when Redis is unavailable.
 */
const createRateLimiter = ({
  name = "default",
  windowMs = 60 * 1000,
  maxRequests = 60,
  message = "Too many requests. Please wait before trying again.",
  keyGenerator = null,
  skip = null,
} = {}) => {
  const localBuckets = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of localBuckets.entries()) {
      const active = timestamps.filter((t) => now - t < windowMs);
      if (active.length === 0) {
        localBuckets.delete(key);
      } else {
        localBuckets.set(key, active);
      }
    }
  }, Math.max(30_000, windowMs)).unref();

  const evaluateLocal = (key, now) => {
    const timestamps = (localBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      localBuckets.set(key, timestamps);
      return { allowed: false, remaining: 0, retryAfterSeconds: retryAfter };
    }
    if (localBuckets.size >= MAX_LOCAL_KEYS && !localBuckets.has(key)) {
      const firstKey = localBuckets.keys().next().value;
      localBuckets.delete(firstKey);
    }
    timestamps.push(now);
    localBuckets.set(key, timestamps);
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - timestamps.length),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  };

  return async (req, res, next) => {
    if (skip && skip(req)) return next();

    const ip = req.ip || req.socket?.remoteAddress || "global";
    const rawKey = keyGenerator
      ? keyGenerator(req, ip)
      : req.body?.mobile
      ? `${ip}:${String(req.body.mobile).trim()}`
      : ip;
    const key = `rl:${name}:${rawKey}`;
    const now = Date.now();

    let result;
    const redis = getRedisClient();
    if (redis && isRedisReady()) {
      try {
        const member = `${now}-${crypto.randomBytes(4).toString("hex")}`;
        const reply = await redis.eval(SLIDING_WINDOW_LUA, 1, key, now, windowMs, maxRequests, member);
        result = {
          allowed: Number(reply[0]) === 1,
          remaining: Number(reply[1]),
          retryAfterSeconds: Number(reply[2]),
        };
      } catch (err) {
        log.warn({ limiter: name, err: err.message }, "Redis rate limit fallback to memory");
        result = evaluateLocal(key, now);
      }
    } else {
      result = evaluateLocal(key, now);
    }

    res.setHeader("RateLimit-Limit", String(maxRequests));
    res.setHeader("RateLimit-Remaining", String(result.remaining));
    res.setHeader("RateLimit-Reset", String(result.retryAfterSeconds));

    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        message: `${message} (Try again in ${result.retryAfterSeconds}s)`,
        retryAfterSeconds: result.retryAfterSeconds,
      });
    }

    return next();
  };
};

// Pre-configured tiered limiters
const globalApiLimiter = createRateLimiter({
  name: "global",
  windowMs: 60 * 1000,
  maxRequests: 120,
  message: "Too many API requests from this client.",
  skip: (req) => req.path === "/health" || req.path === "/ready" || req.path === "/metrics",
});

const authLimiter = createRateLimiter({
  name: "auth",
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: "Too many authentication attempts. Please wait before trying again.",
  keyGenerator: (req, ip) => {
    const id = req.body?.identifier || req.body?.mobile || req.body?.email || "";
    return `${ip}:${String(id).trim().toLowerCase().slice(0, 64)}`;
  },
});

const otpLimiter = createRateLimiter({
  name: "otp",
  windowMs: 5 * 60 * 1000,
  maxRequests: 5,
  message: "Too many OTP verification attempts. Please wait a few minutes before requesting a new code.",
  keyGenerator: (req, ip) => `${ip}:${String(req.body?.mobile || req.body?.email || "").trim().slice(0, 64)}`,
});

const mutationLimiter = createRateLimiter({
  name: "mutation",
  windowMs: 60 * 1000,
  maxRequests: 30,
  message: "Too many write requests. Please slow down.",
  keyGenerator: (req, ip) => {
    const actor = req.vendor?.id || req.customer?.id || req.admin?.id || ip;
    return String(actor);
  },
});

const searchLimiter = createRateLimiter({
  name: "search",
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: "Too many search requests. Please wait a moment.",
});

const uploadLimiter = createRateLimiter({
  name: "upload",
  windowMs: 60 * 1000,
  maxRequests: 15,
  message: "Too many image uploads. Please wait a moment.",
});

module.exports = {
  createRateLimiter,
  globalApiLimiter,
  authLimiter,
  otpLimiter,
  mutationLimiter,
  searchLimiter,
  uploadLimiter,
};
