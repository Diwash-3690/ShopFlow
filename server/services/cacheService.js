const crypto = require("crypto");
const { getRedisClient, isRedisReady } = require("../config/redis");
const { getCircuitBreaker } = require("../utils/circuitBreaker");
const { getChildLogger } = require("../utils/logger");
const { cacheOperationsTotal } = require("../telemetry/metrics");
const { withSpan } = require("../telemetry/tracing");

const log = getChildLogger("cache");

const redisBreaker = getCircuitBreaker("redis-cache", {
  failureThreshold: 4,
  resetTimeoutMs: 10_000,
  timeoutMs: 1500,
});

// Bounded L1 in-memory LRU-like cache (safety fallback & ultra-hot reads)
const MAX_L1_ENTRIES = 1000;
const l1Store = new Map();
const l1Versions = new Map();
const inflight = new Map(); // singleflight coalescing against cache stampede

let hits = 0;
let misses = 0;

function setL1(key, serializedValue, ttlSeconds) {
  if (l1Store.size >= MAX_L1_ENTRIES) {
    const oldestKey = l1Store.keys().next().value;
    l1Store.delete(oldestKey);
  }
  l1Store.set(key, {
    value: serializedValue,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

function getL1(key) {
  const entry = l1Store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    l1Store.delete(key);
    return null;
  }
  // Refresh LRU recency
  l1Store.delete(key);
  l1Store.set(key, entry);
  return entry.value;
}

function hashKeyPart(obj) {
  return crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 16);
}

/**
 * O(1) namespace versioning eliminates blocking KEYS * scans on invalidation.
 */
async function getNamespaceVersion(namespace) {
  const verKey = `ns_ver:${namespace}`;
  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      const val = await redisBreaker.execute(() => redis.get(verKey));
      if (val) {
        l1Versions.set(namespace, val);
        return val;
      }
      await redisBreaker.execute(() => redis.set(verKey, "1"));
      l1Versions.set(namespace, "1");
      return "1";
    } catch {
      // fall back to L1 version
    }
  }
  if (!l1Versions.has(namespace)) {
    l1Versions.set(namespace, "1");
  }
  return l1Versions.get(namespace);
}

async function bumpNamespaceVersion(namespace) {
  const verKey = `ns_ver:${namespace}`;
  const currentNum = Number(l1Versions.get(namespace) || "1");
  const nextLocal = String(currentNum + 1);
  l1Versions.set(namespace, nextLocal);

  // Evict local L1 entries for that namespace immediately
  for (const key of l1Store.keys()) {
    if (key.includes(`:${namespace}:`)) {
      l1Store.delete(key);
    }
  }

  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      const newVer = await redisBreaker.execute(() => redis.incr(verKey));
      l1Versions.set(namespace, String(newVer));
    } catch (err) {
      log.warn({ namespace, err: err.message }, "Failed to bump Redis cache namespace");
    }
  }
}

async function buildVersionedKey(namespaces, suffix) {
  const nsList = Array.isArray(namespaces) ? namespaces : [namespaces];
  const parts = await Promise.all(
    nsList.map(async (ns) => `${ns}@${await getNamespaceVersion(ns)}`)
  );
  return `v1:${parts.join("|")}:${suffix}`;
}

/**
 * Cache-aside fetch with:
 * - L1 (in-memory) + L2 (Redis)
 * - Singleflight coalescing (prevents thundering herd / cache stampede)
 * - Circuit breaker protecting API latency if Redis stalls
 * Returns { value, cacheStatus: "HIT" | "MISS" | "COALESCED", backend: "redis" | "memory" | "origin" }
 */
async function getOrSet(namespaces, suffix, ttlSeconds, fetcher) {
  const key = await buildVersionedKey(namespaces, suffix);

  return withSpan("cache.getOrSet", { "cache.key": suffix, "cache.ttl": ttlSeconds }, async (span) => {
    // 1. Check L2 Redis first if ready (keeps multi-replica instances strongly consistent on invalidation)
    const redis = getRedisClient();
    if (redis && isRedisReady()) {
      try {
        const cached = await redisBreaker.execute(() => redis.get(key));
        if (cached !== null) {
          hits += 1;
          cacheOperationsTotal.inc({ result: "hit", backend: "redis" });
          span.setAttribute("cache.hit", true);
          span.setAttribute("cache.backend", "redis");
          return { value: JSON.parse(cached), cacheStatus: "HIT", backend: "redis" };
        }
      } catch {
        // Redis unavailable — fall through to L1 / origin
      }
    } else {
      // 2. Standalone / degraded L1 memory fallback
      const local = getL1(key);
      if (local !== null) {
        hits += 1;
        cacheOperationsTotal.inc({ result: "hit", backend: "memory" });
        span.setAttribute("cache.hit", true);
        span.setAttribute("cache.backend", "memory");
        return { value: JSON.parse(local), cacheStatus: "HIT", backend: "memory" };
      }
    }

    // 3. Singleflight request coalescing for concurrent cold-key requests
    if (inflight.has(key)) {
      const value = await inflight.get(key);
      hits += 1;
      cacheOperationsTotal.inc({ result: "coalesced", backend: "singleflight" });
      span.setAttribute("cache.hit", true);
      span.setAttribute("cache.coalesced", true);
      return { value, cacheStatus: "HIT", backend: "singleflight" };
    }

    misses += 1;
    cacheOperationsTotal.inc({ result: "miss", backend: "origin" });
    span.setAttribute("cache.hit", false);

    const promise = (async () => {
      try {
        const freshValue = await fetcher();
        if (freshValue !== undefined && freshValue !== null) {
          const serialized = JSON.stringify(freshValue);
          if (redis && isRedisReady()) {
            try {
              await redisBreaker.execute(() => redis.set(key, serialized, "EX", ttlSeconds));
            } catch {
              setL1(key, serialized, Math.min(ttlSeconds, 30));
            }
          } else {
            setL1(key, serialized, ttlSeconds);
          }
        }
        return freshValue;
      } finally {
        inflight.delete(key);
      }
    })();

    inflight.set(key, promise);
    const value = await promise;
    return { value, cacheStatus: "MISS", backend: "origin" };
  });
}

async function invalidateShopCache(shopId, publicShopId = null) {
  const tasks = [bumpNamespaceVersion("shops_search")];
  if (shopId) {
    tasks.push(bumpNamespaceVersion(`shop:${shopId}`));
    tasks.push(bumpNamespaceVersion(`vendor_dash:${shopId}`));
  }
  if (publicShopId && publicShopId !== shopId) {
    tasks.push(bumpNamespaceVersion(`shop:${publicShopId}`));
  }
  await Promise.all(tasks);
}

async function invalidateVendorDashboard(shopId) {
  if (!shopId) return;
  await bumpNamespaceVersion(`vendor_dash:${shopId}`);
}

async function invalidateGlobalShopsCache() {
  await bumpNamespaceVersion("shops_search");
}

function getCacheStats() {
  const total = hits + misses;
  return {
    backend: isRedisReady() ? "redis" : "memory-fallback",
    hits,
    misses,
    hitRatePct: total > 0 ? Number(((hits / total) * 100).toFixed(1)) : 0,
    l1Entries: l1Store.size,
    inflightCoalesced: inflight.size,
    breaker: redisBreaker.getStatus(),
  };
}

function resetCacheForTests() {
  l1Store.clear();
  l1Versions.clear();
  inflight.clear();
  hits = 0;
  misses = 0;
}

module.exports = {
  getOrSet,
  hashKeyPart,
  bumpNamespaceVersion,
  invalidateShopCache,
  invalidateVendorDashboard,
  invalidateGlobalShopsCache,
  getCacheStats,
  resetCacheForTests,
};
