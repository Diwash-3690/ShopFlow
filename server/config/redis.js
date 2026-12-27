const Redis = require("ioredis");
const { getEnv } = require("./env");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("redis");

let client = null;
let ready = false;
let initialized = false;

function createRedisConnection({ purpose = "default", forBullMQ = false } = {}) {
  const env = getEnv();
  if (!env.REDIS_URL) return null;

  const conn = new Redis(env.REDIS_URL, {
    keyPrefix: forBullMQ ? undefined : env.REDIS_KEY_PREFIX,
    connectTimeout: 3000,
    commandTimeout: forBullMQ ? undefined : 2000,
    maxRetriesPerRequest: forBullMQ ? null : 2,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 8) return Math.min(times * 2000, 30_000);
      return Math.min(times * 200, 2000);
    },
  });

  conn.on("ready", () => {
    if (purpose === "default") ready = true;
    log.info({ purpose }, "Redis connection ready");
  });

  conn.on("close", () => {
    if (purpose === "default") ready = false;
  });

  conn.on("error", (err) => {
    if (purpose === "default") ready = false;
    log.warn({ purpose, err: err.message }, "Redis error (graceful fallback active)");
  });

  return conn;
}

function getRedisClient() {
  if (initialized) return client;
  initialized = true;

  const env = getEnv();
  if (!env.REDIS_URL || env.isTest) {
    if (!env.isTest) {
      log.info("REDIS_URL not set; running with bounded in-memory L1 fallback");
    }
    client = null;
    return null;
  }

  client = createRedisConnection({ purpose: "default" });
  client.connect().catch((err) => {
    log.warn({ err: err.message }, "Initial Redis connect failed; L1 fallback active");
  });
  return client;
}

function isRedisReady() {
  return Boolean(client && ready && client.status === "ready");
}

async function pingRedis() {
  if (!isRedisReady()) return { status: "fallback", latencyMs: null };
  const start = Date.now();
  try {
    await client.ping();
    return { status: "connected", latencyMs: Date.now() - start };
  } catch (err) {
    return { status: "degraded", error: err.message, latencyMs: null };
  }
}

async function closeRedis() {
  if (!client) return;
  try {
    await client.quit();
  } catch {
    client.disconnect();
  } finally {
    client = null;
    ready = false;
    initialized = false;
  }
}

module.exports = {
  createRedisConnection,
  getRedisClient,
  isRedisReady,
  pingRedis,
  closeRedis,
};
