require("dotenv").config();

const { initTracing, shutdownTracing } = require("../telemetry/tracing");
initTracing();

const { getChildLogger } = require("../utils/logger");
const prisma = require("../config/prisma");
const { getRedisClient, closeRedis } = require("../config/redis");
const { initQueue, closeQueue } = require("../queues/jobQueue");
const { registerAllJobHandlers } = require("./registerHandlers");

const log = getChildLogger("worker");

async function startWorker() {
  registerAllJobHandlers();
  getRedisClient();

  const q = initQueue({ startWorker: true });
  if (!q) {
    log.warn("Worker started without REDIS_URL; exiting gracefully (API runs inline async fallback).");
    return;
  }

  await prisma.$connect();
  log.info("ShopFlow dedicated background worker connected and listening for jobs");

  const shutdown = async (signal) => {
    log.info({ signal }, "Shutting down background worker gracefully");
    await closeQueue();
    await closeRedis();
    await prisma.closeDatabase();
    await shutdownTracing();
    process.exit(0);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startWorker().catch((err) => {
  log.fatal({ err: err.message }, "Worker failed to start");
  process.exit(1);
});
