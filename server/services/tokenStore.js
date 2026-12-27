const { getRedisClient, isRedisReady } = require("../config/redis");
const { hashToken } = require("../utils/jwt");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("token-store");

// Bounded fallback stores when Redis is unavailable (single-node dev/test only)
const MAX_ENTRIES = 5000;
const revokedJtis = new Map(); // jti -> expiresAtMs
const refreshFamilies = new Map(); // hash -> { familyId, userId, role, expiresAtMs, used }
const familyIndex = new Map(); // familyId -> Set<hash>

function pruneMap(map) {
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    const exp = typeof v === "number" ? v : v.expiresAtMs;
    if (exp && now > exp) map.delete(k);
  }
  while (map.size > MAX_ENTRIES) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

async function revokeAccessToken(jti, ttlSeconds = 900) {
  if (!jti) return;
  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      await redis.set(`revoked_jti:${jti}`, "1", "EX", Math.max(1, Math.ceil(ttlSeconds)));
      return;
    } catch (err) {
      log.warn({ err: err.message }, "Redis revokeAccessToken fallback");
    }
  }
  pruneMap(revokedJtis);
  revokedJtis.set(jti, Date.now() + ttlSeconds * 1000);
}

async function isAccessTokenRevoked(jti) {
  if (!jti) return false;
  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      const hit = await redis.get(`revoked_jti:${jti}`);
      return hit === "1";
    } catch {
      // fall through
    }
  }
  const exp = revokedJtis.get(jti);
  if (!exp) return false;
  if (Date.now() > exp) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

async function storeRefreshToken({ token, familyId, userId, role, ttlSeconds }) {
  const digest = hashToken(token);
  const meta = JSON.stringify({ familyId, userId, role, used: false });
  const redis = getRedisClient();

  if (redis && isRedisReady()) {
    try {
      const multi = redis.multi();
      multi.set(`rt:${digest}`, meta, "EX", ttlSeconds);
      multi.sadd(`rt_fam:${familyId}`, digest);
      multi.expire(`rt_fam:${familyId}`, ttlSeconds);
      await multi.exec();
      return;
    } catch (err) {
      log.warn({ err: err.message }, "Redis storeRefreshToken fallback");
    }
  }

  pruneMap(refreshFamilies);
  refreshFamilies.set(digest, {
    familyId,
    userId,
    role,
    used: false,
    expiresAtMs: Date.now() + ttlSeconds * 1000,
  });
  if (!familyIndex.has(familyId)) familyIndex.set(familyId, new Set());
  familyIndex.get(familyId).add(digest);
}

async function revokeRefreshFamily(familyId) {
  if (!familyId) return;
  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      const members = await redis.smembers(`rt_fam:${familyId}`);
      if (members.length > 0) {
        await redis.del(...members.map((d) => `rt:${d}`), `rt_fam:${familyId}`);
      } else {
        await redis.del(`rt_fam:${familyId}`);
      }
      return;
    } catch {
      // fall through
    }
  }
  const hashes = familyIndex.get(familyId);
  if (hashes) {
    for (const h of hashes) refreshFamilies.delete(h);
    familyIndex.delete(familyId);
  }
}

/**
 * Rotate a refresh token:
 * - Unknown token -> { valid: false, reason: "NOT_FOUND" }
 * - Already used token -> REUSE ATTACK DETECTED! Revokes entire family!
 * - Valid -> marks consumed and returns { valid: true, record }
 */
async function consumeRefreshToken(token) {
  const digest = hashToken(token);
  const redis = getRedisClient();

  if (redis && isRedisReady()) {
    try {
      const raw = await redis.get(`rt:${digest}`);
      if (!raw) return { valid: false, reason: "NOT_FOUND" };
      const record = JSON.parse(raw);
      if (record.used) {
        await revokeRefreshFamily(record.familyId);
        log.warn({ familyId: record.familyId, userId: record.userId }, "Refresh token reuse detected; family revoked");
        return { valid: false, reason: "REUSED" };
      }
      record.used = true;
      await redis.set(`rt:${digest}`, JSON.stringify(record), "KEEPTTL");
      return { valid: true, record };
    } catch {
      // fall through
    }
  }

  const record = refreshFamilies.get(digest);
  if (!record || Date.now() > record.expiresAtMs) {
    return { valid: false, reason: "NOT_FOUND" };
  }
  if (record.used) {
    await revokeRefreshFamily(record.familyId);
    log.warn({ familyId: record.familyId, userId: record.userId }, "Refresh token reuse detected; family revoked");
    return { valid: false, reason: "REUSED" };
  }
  record.used = true;
  return { valid: true, record };
}

function resetTokenStoreForTests() {
  revokedJtis.clear();
  refreshFamilies.clear();
  familyIndex.clear();
}

module.exports = {
  revokeAccessToken,
  isAccessTokenRevoked,
  storeRefreshToken,
  consumeRefreshToken,
  revokeRefreshFamily,
  resetTokenStoreForTests,
};
