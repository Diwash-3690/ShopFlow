const cluster = require("cluster");
const os = require("os");
const path = require("path");
const { getEnv } = require("./config/env");
const { logger } = require("./utils/logger");

const env = getEnv();
const workerCount = env.CLUSTER_WORKERS > 0
  ? env.CLUSTER_WORKERS
  : Math.max(2, Math.min(os.cpus().length, 4));

if (cluster.isPrimary) {
  logger.info({ pid: process.pid, workerCount }, "Starting ShopFlow horizontal cluster primary");

  for (let i = 0; i < workerCount; i += 1) {
    cluster.fork();
  }

  let shuttingDown = false;
  cluster.on("exit", (worker, code, signal) => {
    if (shuttingDown) {
      logger.info({ workerPid: worker.process.pid, code, signal }, "Cluster worker exited cleanly");
      return;
    }
    logger.warn({ workerPid: worker.process.pid, code, signal }, "Worker exited unexpectedly; respawning");
    cluster.fork();
  });

  const stopAll = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Forwarding shutdown signal to cluster workers");
    for (const id in cluster.workers) {
      cluster.workers[id]?.process.kill(signal);
    }
    setTimeout(() => process.exit(0), 16_000).unref();
  };

  process.on("SIGTERM", () => stopAll("SIGTERM"));
  process.on("SIGINT", () => stopAll("SIGINT"));
} else {
  require(path.join(__dirname, "index.js"));
}
