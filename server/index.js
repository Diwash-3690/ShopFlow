require("dotenv").config();

// CRITICAL: Initialize OpenTelemetry SDK BEFORE Express/Prisma/HTTP imports
const { initTracing, shutdownTracing } = require("./telemetry/tracing");
initTracing();

const { getEnv } = require("./config/env");
const prisma = require("./config/prisma");
const { getRedisClient, closeRedis } = require("./config/redis");
const { initQueue, closeQueue } = require("./queues/jobQueue");
const { registerAllJobHandlers } = require("./workers/registerHandlers");
const { createApp } = require("./app");
const { logger } = require("./utils/logger");

const env = getEnv();
const readinessState = { ready: false, shuttingDown: false };
const app = createApp({ readinessState });

let server = null;
let isShuttingDown = false;

const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  readinessState.shuttingDown = true;
  readinessState.ready = false;

  logger.info({ signal }, "Graceful shutdown initiated; draining traffic");

  const forceExitTimer = setTimeout(() => {
    logger.error("Forced shutdown after drain timeout");
    process.exit(1);
  }, 15_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      logger.info("HTTP server stopped accepting new connections");
    }
    await closeQueue();
    await closeRedis();
    await prisma.closeDatabase();
    await shutdownTracing();
    logger.info("Shutdown completed cleanly");
    process.exit(0);
  } catch (err) {
    logger.error({ err: err.message }, "Error during graceful shutdown");
    process.exit(1);
  }
};

const connectDatabaseWithRetry = async () => {
  let attempt = 0;
  while (!isShuttingDown) {
    attempt += 1;
    try {
      await prisma.$connect();
      await prisma.$queryRaw`SELECT 1`;
      readinessState.ready = true;
      logger.info({ attempt }, "PostgreSQL connected successfully");
      return;
    } catch (error) {
      readinessState.ready = false;
      const delayMs = Math.min(2000 * attempt, 15_000);
      logger.error(
        { attempt, delayMs, err: error.message },
        "PostgreSQL connection attempt failed; retrying"
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
};

const startServer = async () => {
  try {
    // Register background job handlers & warm Redis/BullMQ connections
    registerAllJobHandlers();
    getRedisClient();
    initQueue({ startWorker: process.env.DISABLE_INLINE_WORKER !== "true" });

    // Bind port immediately on 0.0.0.0 so Render/cloud proxies never hang waiting on cold DB wake-up
    server = app.listen(env.PORT, "0.0.0.0", () => {
      logger.info(
        { port: env.PORT, env: env.NODE_ENV },
        `ShopFlow API listening on http://0.0.0.0:${env.PORT}`
      );
    });

    // Explicit HTTP server timeouts (keepAliveTimeout > standard ALB/Nginx 60s idle timeout)
    server.requestTimeout = 30_000;
    server.headersTimeout = 35_000;
    server.keepAliveTimeout = 65_000;

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    process.on("unhandledRejection", (reason) => {
      logger.error({ reason: String(reason) }, "Unhandled promise rejection");
    });
    process.on("uncaughtException", (err) => {
      logger.fatal({ err: err.message, stack: err.stack }, "Uncaught exception");
      gracefulShutdown("uncaughtException");
    });

    // Connect database asynchronously with retries (keeps /ping responsive during DB wake-up)
    connectDatabaseWithRetry();
  } catch (error) {
    logger.fatal({ err: error.message }, "Failed to start ShopFlow server");
    process.exit(1);
  }
};

startServer();
