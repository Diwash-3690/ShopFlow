const { trace, context, SpanStatusCode } = require("@opentelemetry/api");
const { getEnv } = require("../config/env");

let sdk = null;
let started = false;

/**
 * Initialize OpenTelemetry NodeSDK before Express/Prisma/HTTP imports.
 * Only activates OTLP HTTP exporter when OTEL_EXPORTER_OTLP_ENDPOINT is configured,
 * so local dev and unit tests run cleanly without connection refused errors.
 */
function initTracing() {
  if (started) return sdk;
  started = true;

  const env = getEnv();
  if (env.isTest || !env.OTEL_EXPORTER_OTLP_ENDPOINT) {
    return null;
  }

  try {
    const { NodeSDK } = require("@opentelemetry/sdk-node");
    const {
      getNodeAutoInstrumentations,
    } = require("@opentelemetry/auto-instrumentations-node");
    const {
      OTLPTraceExporter,
    } = require("@opentelemetry/exporter-trace-otlp-http");
    const { resourceFromAttributes } = require("@opentelemetry/resources");
    const {
      ATTR_SERVICE_NAME,
      ATTR_SERVICE_VERSION,
    } = require("@opentelemetry/semantic-conventions");

    const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT.replace(/\/+$/, "");
    const traceExporter = new OTLPTraceExporter({
      url: endpoint.endsWith("/v1/traces") ? endpoint : `${endpoint}/v1/traces`,
      timeoutMillis: 5000,
    });

    const resource = resourceFromAttributes({
      [ATTR_SERVICE_NAME]: env.OTEL_SERVICE_NAME,
      [ATTR_SERVICE_VERSION]: process.env.npm_package_version || "1.0.0",
      "deployment.environment": env.NODE_ENV,
    });

    sdk = new NodeSDK({
      resource,
      traceExporter,
      instrumentations: [
        getNodeAutoInstrumentations({
          "@opentelemetry/instrumentation-fs": { enabled: false },
          "@opentelemetry/instrumentation-dns": { enabled: false },
          "@opentelemetry/instrumentation-net": { enabled: false },
          "@opentelemetry/instrumentation-http": {
            ignoreIncomingRequestHook: (req) =>
              req.url === "/health" || req.url === "/ready" || req.url === "/metrics",
          },
          "@opentelemetry/instrumentation-express": { enabled: true },
          "@opentelemetry/instrumentation-pg": { enabled: true },
          "@opentelemetry/instrumentation-ioredis": { enabled: true },
        }),
      ],
    });

    sdk.start();
    return sdk;
  } catch (err) {
    // Non-fatal: app stays healthy if OTel SDK fails to boot
    console.warn("[telemetry] OpenTelemetry init skipped:", err.message);
    return null;
  }
}

async function shutdownTracing() {
  if (!sdk) return;
  try {
    await sdk.shutdown();
  } catch {
    // ignore shutdown error
  } finally {
    sdk = null;
  }
}

const getTracer = (name = "shopflow-api") => trace.getTracer(name);

/**
 * Execute an async function inside a custom OpenTelemetry span.
 */
async function withSpan(spanName, attributes, fn) {
  const tracer = getTracer();
  return tracer.startActiveSpan(spanName, { attributes }, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.recordException(error);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error?.message || "Span execution failed",
      });
      throw error;
    } finally {
      span.end();
    }
  });
}

function getActiveTraceId() {
  const span = trace.getSpan(context.active());
  const ctx = span?.spanContext();
  if (!ctx?.traceId || ctx.traceId === "00000000000000000000000000000000") {
    return null;
  }
  return ctx.traceId;
}

/**
 * Express middleware propagating W3C traceId header back to clients for support/debugging.
 */
function traceResponseHeaderMiddleware(req, res, next) {
  const traceId = getActiveTraceId();
  if (traceId) {
    res.setHeader("X-Trace-Id", traceId);
  }
  next();
}

module.exports = {
  initTracing,
  shutdownTracing,
  getTracer,
  withSpan,
  getActiveTraceId,
  traceResponseHeaderMiddleware,
};
