const client = require("prom-client");
const { getEnv } = require("../config/env");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("metrics");

const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: "shopflow_" });

const httpRequestDuration = new client.Histogram({
  name: "shopflow_http_request_duration_ms",
  help: "HTTP request duration in milliseconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [5, 10, 25, 50, 100, 200, 350, 500, 750, 1000, 2000, 5000, 10000],
  registers: [register],
});

const httpRequestsTotal = new client.Counter({
  name: "shopflow_http_requests_total",
  help: "Total HTTP requests processed",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

const httpInFlight = new client.Gauge({
  name: "shopflow_http_requests_in_flight",
  help: "Current in-flight HTTP requests",
  registers: [register],
});

const cacheOperationsTotal = new client.Counter({
  name: "shopflow_cache_operations_total",
  help: "Cache operations by result",
  labelNames: ["result", "backend"],
  registers: [register],
});

const circuitBreakerStateGauge = new client.Gauge({
  name: "shopflow_circuit_breaker_state",
  help: "Circuit breaker state (0=CLOSED, 1=HALF_OPEN, 2=OPEN)",
  labelNames: ["name"],
  registers: [register],
});

const queueJobsTotal = new client.Counter({
  name: "shopflow_queue_jobs_total",
  help: "Background jobs by queue and outcome",
  labelNames: ["job", "outcome"],
  registers: [register],
});

// Bounded sliding-window percentile tracker for live JSON monitoring (no unbounded memory)
const MAX_SAMPLES = 2000;
const samples = [];
const routeSamples = new Map();
let totalRequests = 0;
let totalErrors = 0;
let lastSloAlertAt = 0;

function computePercentile(sortedValues, p) {
  if (sortedValues.length === 0) return 0;
  const rank = Math.ceil((p / 100) * sortedValues.length) - 1;
  const idx = Math.max(0, Math.min(sortedValues.length - 1, rank));
  return Number(sortedValues[idx].toFixed(2));
}

function normalizeRoute(req) {
  if (req.route?.path) {
    const base = req.baseUrl || "";
    return `${base}${req.route.path === "/" ? "" : req.route.path}` || "/";
  }
  const raw = (req.originalUrl || req.url || "/").split("?")[0];
  return raw
    .replace(/\/[a-z0-9]{20,}/gi, "/:id")
    .replace(/\/SHOP-[A-Z0-9]+/gi, "/:shopId")
    .replace(/\/\d+/g, "/:num");
}

function recordSample(routeKey, durationMs, statusCode) {
  totalRequests += 1;
  if (statusCode >= 500) totalErrors += 1;

  samples.push({ ts: Date.now(), durationMs, statusCode });
  if (samples.length > MAX_SAMPLES) {
    samples.shift();
  }

  let entry = routeSamples.get(routeKey);
  if (!entry) {
    if (routeSamples.size > 150) {
      // Evict oldest key to keep cardinality strictly bounded
      const firstKey = routeSamples.keys().next().value;
      routeSamples.delete(firstKey);
    }
    entry = { durations: [], count: 0, errors: 0 };
    routeSamples.set(routeKey, entry);
  }
  entry.count += 1;
  if (statusCode >= 500) entry.errors += 1;
  entry.durations.push(durationMs);
  if (entry.durations.length > 200) {
    entry.durations.shift();
  }

  // SLO breach alerting (rate-limited to once per minute)
  const env = getEnv();
  if (samples.length >= 20 && Date.now() - lastSloAlertAt > 60_000) {
    const snapshot = getLatencySnapshot(5 * 60 * 1000);
    if (snapshot.p95Ms > env.LATENCY_SLO_P95_MS) {
      lastSloAlertAt = Date.now();
      log.warn(
        {
          p50Ms: snapshot.p50Ms,
          p95Ms: snapshot.p95Ms,
          p99Ms: snapshot.p99Ms,
          sloP95Ms: env.LATENCY_SLO_P95_MS,
          errorRatePct: snapshot.errorRatePct,
        },
        "API latency SLO breached: p95 exceeds target"
      );
    } else if (snapshot.errorRatePct > env.ERROR_RATE_SLO_PCT) {
      lastSloAlertAt = Date.now();
      log.warn(
        {
          errorRatePct: snapshot.errorRatePct,
          sloErrorRatePct: env.ERROR_RATE_SLO_PCT,
          p95Ms: snapshot.p95Ms,
        },
        "API error-rate SLO breached"
      );
    }
  }
}

function getLatencySnapshot(windowMs = 15 * 60 * 1000) {
  const cutoff = Date.now() - windowMs;
  const recent = samples.filter((s) => s.ts >= cutoff);
  const durations = recent.map((s) => s.durationMs).sort((a, b) => a - b);
  const errors = recent.filter((s) => s.statusCode >= 500).length;

  const topRoutes = Array.from(routeSamples.entries())
    .map(([route, info]) => {
      const sorted = [...info.durations].sort((a, b) => a - b);
      return {
        route,
        requests: info.count,
        errors: info.errors,
        p50Ms: computePercentile(sorted, 50),
        p95Ms: computePercentile(sorted, 95),
        p99Ms: computePercentile(sorted, 99),
      };
    })
    .sort((a, b) => b.p95Ms - a.p95Ms)
    .slice(0, 12);

  const env = getEnv();
  const p95Ms = computePercentile(durations, 95);
  const errorRatePct = recent.length
    ? Number(((errors / recent.length) * 100).toFixed(2))
    : 0;

  return {
    windowSeconds: Math.round(windowMs / 1000),
    sampleCount: recent.length,
    totalRequests,
    totalErrors,
    p50Ms: computePercentile(durations, 50),
    p95Ms,
    p99Ms: computePercentile(durations, 99),
    avgMs: durations.length
      ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2))
      : 0,
    errorRatePct,
    slo: {
      p95TargetMs: env.LATENCY_SLO_P95_MS,
      errorRateTargetPct: env.ERROR_RATE_SLO_PCT,
      p95Healthy: p95Ms <= env.LATENCY_SLO_P95_MS,
      errorRateHealthy: errorRatePct <= env.ERROR_RATE_SLO_PCT,
    },
    routes: topRoutes,
    process: {
      uptimeSeconds: Math.round(process.uptime()),
      memoryRssMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
      heapUsedMb: Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1)),
    },
    timestamp: new Date().toISOString(),
  };
}

function resetMetricsForTests() {
  samples.length = 0;
  routeSamples.clear();
  totalRequests = 0;
  totalErrors = 0;
  lastSloAlertAt = 0;
}

function metricsMiddleware(req, res, next) {
  if (req.path === "/metrics") return next();
  const start = process.hrtime.bigint();
  httpInFlight.inc();

  // Inject Server-Timing header right before headers flush
  const originalWriteHead = res.writeHead;
  res.writeHead = function patchedWriteHead(...args) {
    if (!res.headersSent) {
      const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
      const existing = res.getHeader("Server-Timing");
      const entry = `app;dur=${elapsedMs.toFixed(1)}`;
      res.setHeader("Server-Timing", existing ? `${existing}, ${entry}` : entry);
    }
    return originalWriteHead.apply(this, args);
  };

  let recorded = false;
  const finalize = () => {
    if (recorded) return;
    recorded = true;
    httpInFlight.dec();
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const route = normalizeRoute(req);
    const status = String(res.statusCode || 200);
    const method = req.method || "GET";

    httpRequestDuration.observe({ method, route, status_code: status }, durationMs);
    httpRequestsTotal.inc({ method, route, status_code: status });
    recordSample(`${method} ${route}`, durationMs, res.statusCode || 200);
  };

  res.on("finish", finalize);
  res.on("close", finalize);
  next();
}

async function prometheusHandler(req, res) {
  const env = getEnv();
  if (env.METRICS_TOKEN) {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${env.METRICS_TOKEN}`) {
      return res.status(401).json({ success: false, message: "Unauthorized metrics scrape" });
    }
  }
  res.setHeader("Content-Type", register.contentType);
  res.end(await register.metrics());
}

module.exports = {
  register,
  metricsMiddleware,
  prometheusHandler,
  getLatencySnapshot,
  computePercentile,
  resetMetricsForTests,
  cacheOperationsTotal,
  circuitBreakerStateGauge,
  queueJobsTotal,
};
