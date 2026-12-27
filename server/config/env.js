const crypto = require("crypto");
const { z } = require("zod");

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  // Accept existing >=8-char secrets in production so deploys never crash-loop; warn if <32 chars
  JWT_SECRET: z.string().min(8).optional(),
  JWT_REFRESH_SECRET: z.string().min(8).optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),
  JWT_ISSUER: z.string().default("shopflow"),
  JWT_AUDIENCE: z.string().default("shopflow-api"),

  // OTP delivery mode: when no external SMS/email provider is configured, demo helper code stays visible
  OTP_PROVIDER: z.enum(["none", "external"]).default("none"),
  SHOW_DEMO_OTP: z.enum(["true", "false"]).optional(),

  // Redis (optional — graceful L1 / in-memory fallback when omitted)
  REDIS_URL: z.string().optional(),
  REDIS_KEY_PREFIX: z.string().default("shopflow:"),

  // CORS & Cookies
  ALLOWED_ORIGINS: z
    .string()
    .default(
      "https://shoppingflow.vercel.app,http://localhost:5173,http://localhost:3000,http://localhost:5000"
    ),
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).optional(),
  COOKIE_DOMAIN: z.string().optional(),

  // Admin bootstrap (no hardcoded password in production!)
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_USERNAME: z.string().min(3).max(64).optional(),
  ADMIN_PASSWORD: z.string().min(6).optional(),

  // Observability
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default(isTest ? "silent" : isProd ? "info" : "debug"),
  OTEL_SERVICE_NAME: z.string().default("shopflow-api"),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  METRICS_TOKEN: z.string().optional(),
  LATENCY_SLO_P95_MS: z.coerce.number().positive().default(500),
  ERROR_RATE_SLO_PCT: z.coerce.number().min(0).max(100).default(2),

  // Timeouts (ms)
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).default(25000),
  SEARCH_TIMEOUT_MS: z.coerce.number().int().min(1000).default(10000),
  UPLOAD_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30000),
  EXTERNAL_TIMEOUT_MS: z.coerce.number().int().min(500).default(5000),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),

  // Argon2id tuning (OWASP baseline: 19 MiB, t=2, p=1 — safe for 512 MB RAM containers)
  ARGON2_MEMORY_COST_KIB: z.coerce.number().int().min(8192).default(19456),
  ARGON2_TIME_COST: z.coerce.number().int().min(2).default(2),
  ARGON2_PARALLELISM: z.coerce.number().int().min(1).default(1),

  // Uploads / Stateless Storage
  UPLOAD_DIR: z.string().optional(),
  PUBLIC_BASE_URL: z.string().optional(),
  MAX_IMAGE_UPLOAD_BYTES: z.coerce.number().int().min(1024).default(5 * 1024 * 1024),

  // Scaling / Clustering
  CLUSTER_WORKERS: z.coerce.number().int().min(0).default(0),
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;
  const prod = data.NODE_ENV === "production";

  if (prod && !data.JWT_SECRET) {
    throw new Error("JWT_SECRET is required in production");
  }
  if (prod && data.JWT_SECRET && data.JWT_SECRET.length < 32) {
    console.warn(
      `[config] SECURITY WARNING: JWT_SECRET is ${data.JWT_SECRET.length} chars (<32). Rotate to >=32 random chars when convenient.`
    );
  }
  if (prod && data.ADMIN_PASSWORD && data.ADMIN_PASSWORD.length < 10) {
    console.warn(
      "[config] SECURITY WARNING: ADMIN_PASSWORD is shorter than 10 chars. Consider using a stronger passphrase."
    );
  }
  if (prod && !data.DATABASE_URL) {
    throw new Error("DATABASE_URL is required in production");
  }

  const allowedOrigins = data.ALLOWED_ORIGINS.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  // Derive safe SameSite default:
  // Cross-origin deployments (e.g. shoppingflow.vercel.app -> render.com) need SameSite=None; Secure in prod.
  const defaultSameSite = prod ? "none" : "lax";
  const cookieSameSite = data.COOKIE_SAMESITE || defaultSameSite;
  const showDemoOtp =
    data.SHOW_DEMO_OTP !== undefined
      ? data.SHOW_DEMO_OTP === "true"
      : data.OTP_PROVIDER === "none";

  const effectiveJwtSecret = data.JWT_SECRET || (prod ? "" : "dev-insecure-jwt-secret-change-me");
  const effectiveRefreshSecret =
    data.JWT_REFRESH_SECRET ||
    crypto.createHash("sha256").update(`${effectiveJwtSecret}:refresh`).digest("hex");

  return {
    ...data,
    isProd: prod,
    isTest: data.NODE_ENV === "test",
    isDev: data.NODE_ENV === "development",
    allowedOrigins,
    cookieSameSite,
    cookieSecure: prod || cookieSameSite === "none",
    showDemoOtp,
    jwtSecret: effectiveJwtSecret,
    jwtRefreshSecret: effectiveRefreshSecret,
  };
}

let cachedEnv = null;
const getEnv = () => {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }
  return cachedEnv;
};

const resetEnvCache = () => {
  cachedEnv = null;
};

module.exports = {
  getEnv,
  loadEnv,
  resetEnvCache,
};
