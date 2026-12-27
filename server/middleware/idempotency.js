const crypto = require("crypto");
const { getRedisClient, isRedisReady } = require("../config/redis");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("idempotency");

const KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const DEFAULT_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const IN_PROGRESS_TTL_SECONDS = 60;
const MAX_LOCAL_KEYS = 2000;

const localStore = new Map();

function pruneLocal() {
  const now = Date.now();
  for (const [k, entry] of localStore.entries()) {
    if (now > entry.expiresAt) localStore.delete(k);
  }
  while (localStore.size > MAX_LOCAL_KEYS) {
    localStore.delete(localStore.keys().next().value);
  }
}

function fingerprintRequest(req) {
  const payload = JSON.stringify({
    method: req.method,
    path: (req.originalUrl || req.url || "").split("?")[0],
    body: req.body || null,
  });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

function buildScopeKey(req, rawKey) {
  const actor = req.vendor?.id || req.customer?.id || req.admin?.id || req.ip || "anon";
  const path = (req.originalUrl || req.url || "").split("?")[0];
  return `idem:${actor}:${req.method}:${path}:${rawKey}`;
}

async function acquireSlot(storeKey, fingerprint) {
  const pendingPayload = JSON.stringify({ state: "IN_PROGRESS", fingerprint, startedAt: Date.now() });
  const redis = getRedisClient();

  if (redis && isRedisReady()) {
    try {
      const ok = await redis.set(storeKey, pendingPayload, "EX", IN_PROGRESS_TTL_SECONDS, "NX");
      if (ok === "OK") return { acquired: true, backend: "redis" };
      const existingRaw = await redis.get(storeKey);
      return {
        acquired: false,
        backend: "redis",
        existing: existingRaw ? JSON.parse(existingRaw) : null,
      };
    } catch (err) {
      log.warn({ err: err.message }, "Redis idempotency fallback to memory");
    }
  }

  pruneLocal();
  const current = localStore.get(storeKey);
  if (current && Date.now() <= current.expiresAt) {
    return { acquired: false, backend: "memory", existing: current.data };
  }
  localStore.set(storeKey, {
    data: { state: "IN_PROGRESS", fingerprint, startedAt: Date.now() },
    expiresAt: Date.now() + IN_PROGRESS_TTL_SECONDS * 1000,
  });
  return { acquired: true, backend: "memory" };
}

async function saveResult(storeKey, backend, record, ttlSeconds) {
  const serialized = JSON.stringify(record);
  if (backend === "redis" && isRedisReady()) {
    try {
      await getRedisClient().set(storeKey, serialized, "EX", ttlSeconds);
      return;
    } catch {
      // fall back to local
    }
  }
  pruneLocal();
  localStore.set(storeKey, {
    data: record,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

async function releaseSlot(storeKey, backend) {
  if (backend === "redis" && isRedisReady()) {
    try {
      await getRedisClient().del(storeKey);
      return;
    } catch {
      // ignore
    }
  }
  localStore.delete(storeKey);
}

/**
 * Stripe-grade Idempotency-Key middleware for mutating endpoints.
 * - Optional unless `required: true` (preserves backwards compatibility with existing callers)
 * - SHA-256 request fingerprint prevents reusing the same key with different payload (422)
 * - Concurrent duplicate returns 409 Conflict
 * - Completed duplicate replays exact status + JSON body with X-Idempotency-Replayed: true
 * - 5xx responses are NOT cached so callers can safely retry
 */
function idempotency({ ttlSeconds = DEFAULT_TTL_SECONDS, required = false } = {}) {
  return async (req, res, next) => {
    const rawKey = req.headers["idempotency-key"];
    if (!rawKey) {
      if (required) {
        return res.status(400).json({
          success: false,
          code: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Idempotency-Key header is required for this endpoint.",
        });
      }
      return next();
    }

    const key = String(rawKey).trim();
    if (!KEY_PATTERN.test(key)) {
      return res.status(400).json({
        success: false,
        code: "IDEMPOTENCY_KEY_INVALID",
        message: "Idempotency-Key must be 8-128 characters (alphanumeric, '.', '_', ':', '-').",
      });
    }

    const fingerprint = fingerprintRequest(req);
    const storeKey = buildScopeKey(req, key);
    const slot = await acquireSlot(storeKey, fingerprint);

    if (!slot.acquired) {
      const existing = slot.existing;
      if (existing?.fingerprint && existing.fingerprint !== fingerprint) {
        return res.status(422).json({
          success: false,
          code: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
          message: "Idempotency-Key was already used with a different request payload.",
        });
      }

      if (existing?.state === "COMPLETED") {
        res.setHeader("X-Idempotency-Replayed", "true");
        return res.status(existing.statusCode || 200).json(existing.body);
      }

      return res.status(409).json({
        success: false,
        code: "IDEMPOTENCY_REQUEST_IN_PROGRESS",
        message: "A request with this Idempotency-Key is currently being processed. Please retry shortly.",
      });
    }

    let settled = false;
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (!settled) {
        settled = true;
        const statusCode = res.statusCode || 200;
        if (statusCode >= 500) {
          releaseSlot(storeKey, slot.backend).catch(() => {});
        } else {
          saveResult(
            storeKey,
            slot.backend,
            {
              state: "COMPLETED",
              fingerprint,
              statusCode,
              body,
              completedAt: Date.now(),
            },
            ttlSeconds
          ).catch(() => {});
        }
      }
      return originalJson(body);
    };

    res.on("close", () => {
      if (!settled && !res.writableEnded) {
        settled = true;
        releaseSlot(storeKey, slot.backend).catch(() => {});
      }
    });

    return next();
  };
}

function resetIdempotencyForTests() {
  localStore.clear();
}

module.exports = {
  idempotency,
  resetIdempotencyForTests,
};
