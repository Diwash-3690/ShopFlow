const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const { getEnv } = require("./config/env");
const prisma = require("./config/prisma");
const { pingRedis } = require("./config/redis");
const { getQueueStatus } = require("./queues/jobQueue");
const { httpLogger, getChildLogger } = require("./utils/logger");
const { traceResponseHeaderMiddleware } = require("./telemetry/tracing");
const { metricsMiddleware, prometheusHandler } = require("./telemetry/metrics");
const { brotliCompression } = require("./middleware/compression");
const { requestTimeout } = require("./middleware/timeout");
const { globalApiLimiter } = require("./middleware/rateLimiter");
const { csrfProtection } = require("./middleware/csrf");

const log = getChildLogger("app");

function createApp({ readinessState = { ready: true, shuttingDown: false } } = {}) {
  const env = getEnv();
  const app = express();

  // Required behind Vercel/Render/Nginx reverse proxies so req.ip reflects real client IP
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // 1. Security headers (Helmet)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }, // allow /api/uploads WebP images across storefront origin
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "img-src": ["'self'", "data:", "https:"],
        },
      },
      hsts: env.isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    })
  );

  // 2. Request correlation ID, structured HTTP logging, tracing headers, metrics & Server-Timing
  app.use(httpLogger);
  app.use(traceResponseHeaderMiddleware);
  app.use(metricsMiddleware);

  // 3. Strict CORS allowlist (closes previous open-origin callback bug)
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true); // mobile apps, curl, Postman, server-to-server
        if (
          env.allowedOrigins.includes(origin) ||
          (!env.isProd && /^https?:\/\/localhost(:\d+)?$/.test(origin)) ||
          origin.endsWith(".vercel.app")
        ) {
          return callback(null, true);
        }
        const err = new Error(`Origin ${origin} is not permitted by CORS policy`);
        err.status = 403;
        return callback(err, false);
      },
      credentials: true,
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "Idempotency-Key",
        "X-Request-Id",
        "traceparent",
      ],
      exposedHeaders: [
        "X-Request-Id",
        "X-Trace-Id",
        "X-Instance-Id",
        "X-Cache",
        "X-Idempotency-Replayed",
        "Server-Timing",
        "RateLimit-Limit",
        "RateLimit-Remaining",
        "RateLimit-Reset",
        "Retry-After",
      ],
    })
  );

  // 4. Brotli-first response compression (falls back to gzip)
  app.use(brotliCompression({ threshold: 1024, brotliQuality: 4 }));

  // 5. Cookies & bounded JSON body parser (prevents payload DoS)
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));

  // 6. Health, Readiness & Prometheus Metrics endpoints (before rate limiting/CSRF)
  app.get("/", (req, res) => {
    res.send("Welcome to ShopFlow Backend");
  });

  // Ultra-lightweight keep-alive endpoint for external cron pingers (no DB query, instant 200)
  app.get("/ping", (req, res) => {
    return res.status(200).json({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  // Liveness probe: process is up & database reachable
  app.get("/health", async (req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const [redis, queue] = await Promise.all([pingRedis(), getQueueStatus()]);
      return res.status(200).json({
        status: "ok",
        database: "connected",
        redis: redis.status,
        queue: { backend: queue.backend, waiting: queue.waiting ?? 0 },
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      log.error({ err: error.message }, "Health check failed");
      return res.status(503).json({
        status: "error",
        database: "disconnected",
        error: env.isProd ? "Database unavailable" : error.message,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Readiness probe: returns 503 during graceful shutdown so load balancer drains cleanly
  app.get("/ready", async (req, res) => {
    if (readinessState.shuttingDown || !readinessState.ready) {
      return res.status(503).json({
        status: "draining",
        ready: false,
        timestamp: new Date().toISOString(),
      });
    }
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.status(200).json({
        status: "ready",
        ready: true,
        timestamp: new Date().toISOString(),
      });
    } catch {
      return res.status(503).json({
        status: "not_ready",
        ready: false,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Prometheus text exposition endpoint (supports optional METRICS_TOKEN auth)
  app.get("/metrics", prometheusHandler);

  // 7. Global API rate limit, timeout budget & CSRF guard for cookie-authenticated mutations
  app.use("/api", globalApiLimiter);
  app.use("/api", requestTimeout(env.REQUEST_TIMEOUT_MS));
  app.use("/api", csrfProtection);

  // 8. Mount API routes
  const authRoutes = require("./routes/authRoutes");
  const shopRoutes = require("./routes/shopRoutes");
  const productRoutes = require("./routes/productRoutes");
  const categoryRoutes = require("./routes/categoryRoutes");
  const notificationRoutes = require("./routes/notificationRoutes");
  const orderRoutes = require("./routes/orderRoutes");
  const customerRoutes = require("./routes/customerRoutes");
  const billRoutes = require("./routes/billRoutes");
  const ownerRoutes = require("./routes/ownerRoutes");
  const archiveRoutes = require("./routes/archiveRoutes");
  const dashboardRoutes = require("./routes/dashboardRoutes");
  const reportRoutes = require("./routes/reportRoutes");
  const adminRoutes = require("./routes/adminRoutes");
  const uploadRoutes = require("./routes/uploadRoutes");

  app.use("/api/auth", authRoutes);
  app.use("/api/shops", shopRoutes);
  app.use("/api/products", productRoutes);
  app.use("/api/categories", categoryRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/customers", customerRoutes);
  app.use("/api/bills", billRoutes);
  app.use("/api/owners", ownerRoutes);
  app.use("/api/archived-bills", archiveRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/uploads", uploadRoutes);

  // 9. Structured 404 handler for unknown API routes
  app.use("/api", (req, res) => {
    res.status(404).json({
      success: false,
      code: "NOT_FOUND",
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
      requestId: req.id,
    });
  });

  // 10. Centralized error handler (never leak stack traces in production)
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) {
      log.error({ err: err.message, stack: err.stack, requestId: req.id }, "Unhandled server error");
    } else {
      log.warn({ err: err.message, status, requestId: req.id }, "Handled client error");
    }
    if (res.headersSent) return next(err);
    return res.status(status).json({
      success: false,
      code: err.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
      message: status >= 500 && env.isProd ? "Internal Server Error" : err.message || "Internal Server Error",
      requestId: req.id,
    });
  });

  return app;
}

module.exports = { createApp };
