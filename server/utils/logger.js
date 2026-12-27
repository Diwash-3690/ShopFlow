const crypto = require("crypto");
const os = require("os");
const pino = require("pino");
const pinoHttp = require("pino-http");
const { getEnv } = require("../config/env");

let getActiveTraceContext = () => ({});
try {
  // Optional lazy wiring so logger has zero circular dep with tracing.js
  const { trace, context } = require("@opentelemetry/api");
  getActiveTraceContext = () => {
    const span = trace.getSpan(context.active());
    if (!span) return {};
    const ctx = span.spanContext();
    if (!ctx || !ctx.traceId || ctx.traceId === "00000000000000000000000000000000") {
      return {};
    }
    return {
      traceId: ctx.traceId,
      spanId: ctx.spanId,
    };
  };
} catch {
  // OTel API optional fallback
}

const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-csrf-token']",
  "req.headers['x-api-key']",
  "res.headers['set-cookie']",
  "password",
  "passwordHash",
  "currentPassword",
  "newPassword",
  "token",
  "accessToken",
  "refreshToken",
  "otp",
  "code",
  "codeHash",
  "devCode",
  "jwtSecret",
  "secret",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.codeHash",
  "*.providerTransactionId",
  "*.authorization",
  "*.cookie",
];

const env = getEnv();
const instanceId = `${os.hostname()}-${process.pid}`;

const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: env.OTEL_SERVICE_NAME,
    env: env.NODE_ENV,
    instanceId,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  mixin() {
    return getActiveTraceContext();
  },
});

const getChildLogger = (component) => logger.child({ component });

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{6,128}$/;

const httpLogger = pinoHttp({
  logger,
  genReqId(req, res) {
    const incoming = req.headers["x-request-id"];
    const requestId =
      typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming)
        ? incoming
        : crypto.randomUUID();
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("X-Instance-Id", instanceId);
    return requestId;
  },
  customProps(req) {
    return {
      userRole: req.admin ? "ADMIN" : req.vendor ? "VENDOR" : req.customer ? "CUSTOMER" : "ANON",
      userId: req.admin?.id || req.vendor?.id || req.customer?.id || undefined,
    };
  },
  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    if (req.url === "/health" || req.url === "/ready" || req.url === "/metrics") return "debug";
    return "info";
  },
  customSuccessMessage(req, res) {
    return `${req.method} ${req.url} -> ${res.statusCode}`;
  },
  customErrorMessage(req, res, err) {
    return `${req.method} ${req.url} -> ${res.statusCode}: ${err?.message || "error"}`;
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url,
        remoteAddress: req.remoteAddress,
        userAgent: req.headers?.["user-agent"],
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
  autoLogging: {
    ignore(req) {
      return env.isTest || req.url === "/favicon.ico";
    },
  },
});

module.exports = {
  logger,
  getChildLogger,
  httpLogger,
  instanceId,
};
