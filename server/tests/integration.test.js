process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "integration-test-jwt-secret-key-at-least-32-chars";
process.env.LOG_LEVEL = "silent";

const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const zlib = require("zlib");
const express = require("express");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const sharp = require("sharp");

const { resetEnvCache, getEnv } = require("../config/env");
resetEnvCache();

const prisma = require("../config/prisma");
const { createApp } = require("../app");
const { hashPassword, verifyPassword, isLegacyBcryptHash } = require("../utils/password");
const { signAccessToken, signRefreshToken, verifyAccessToken } = require("../utils/jwt");
const { CircuitBreaker, CircuitOpenError, STATES } = require("../utils/circuitBreaker");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");
const { getOrSet, invalidateShopCache, resetCacheForTests } = require("../services/cacheService");
const { resetTokenStoreForTests, storeRefreshToken, consumeRefreshToken, revokeAccessToken, isAccessTokenRevoked } = require("../services/tokenStore");
const { createRateLimiter } = require("../middleware/rateLimiter");
const { idempotency, resetIdempotencyForTests } = require("../middleware/idempotency");
const { requestTimeout } = require("../middleware/timeout");
const { registerJobHandler, enqueueJob, getFallbackDlqForTests, resetFallbackQueueForTests } = require("../queues/jobQueue");
const { convertToWebpVariants, detectImageMime } = require("../services/storageService");
const { computePercentile, resetMetricsForTests } = require("../telemetry/metrics");

// Stub prisma.$queryRaw and minimal lookups so integration tests run deterministically offline
prisma.$queryRaw = async () => [{ "?column?": 1 }];

const mockVendor = {
  id: "vendor_test_1",
  ownerName: "Owner One",
  mobile: "9999999991",
  isActive: true,
  shop: { id: "shop_test_1", shopId: "SHOP-TEST1", shopName: "Test Store", isActive: true, upiId: "test@okhdfcbank" },
};
const mockVendorOther = {
  id: "vendor_test_2",
  ownerName: "Owner Two",
  mobile: "9999999992",
  isActive: true,
  shop: { id: "shop_test_2", shopId: "SHOP-TEST2", shopName: "Other Store", isActive: true, upiId: "other@okhdfcbank" },
};
const mockCustomer = {
  id: "cust_test_1",
  name: "Alice",
  mobile: "8888888881",
  isActive: true,
};
const mockAdmin = {
  id: "admin_test_1",
  email: "admin@shopflow.com",
  username: "admin",
  name: "Admin",
  role: "ADMIN",
};

prisma.vendor.findUnique = async ({ where }) => {
  if (where.id === mockVendor.id) return mockVendor;
  if (where.id === mockVendorOther.id) return mockVendorOther;
  return null;
};
prisma.customer.findUnique = async ({ where }) => (where.id === mockCustomer.id ? mockCustomer : null);
prisma.admin.findUnique = async ({ where }) => (where.id === mockAdmin.id ? mockAdmin : null);
prisma.order.findUnique = async ({ where }) => {
  if (where.id === "order_1") {
    return {
      id: "order_1",
      orderNumber: "ORD-20261227-ABCD",
      shopId: mockVendor.shop.id,
      pickupId: null,
      status: "AWAITING_PICKUP",
      subtotal: 100,
      totalAmount: 100,
      payment: { status: "PENDING", providerTransactionId: "UTR123456789" },
      shop: mockVendor.shop,
      bill: null,
      items: [],
    };
  }
  return null;
};

describe("ShopFlow Production Engineering Suite (32-item verification)", () => {
  beforeEach(() => {
    resetCacheForTests();
    resetTokenStoreForTests();
    resetIdempotencyForTests();
    resetMetricsForTests();
    resetFallbackQueueForTests();
  });

  // --- FAST: Brotli compression, Caching, Pagination, WebP ---
  test("1. Brotli compression compresses large JSON responses when Accept-Encoding: br", async () => {
    const http = require("node:http");
    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    try {
      const { port } = server.address();
      const { status, headers, body } = await new Promise((resolve, reject) => {
        const req = http.get(
          { port, path: "/metrics", headers: { "Accept-Encoding": "br" } },
          (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () =>
              resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) })
            );
          }
        );
        req.on("error", reject);
      });

      assert.equal(status, 200);
      assert.equal(headers["content-encoding"], "br");
      assert.match(headers["vary"] || "", /accept-encoding/i);
      const decoded = zlib.brotliDecompressSync(body).toString("utf8");
      assert.match(decoded, /shopflow_http_requests_total/);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test("2. Cache-aside coalesces concurrent cold calls and invalidates namespace in O(1)", async () => {
    let dbCalls = 0;
    const fetcher = async () => {
      dbCalls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { shopName: "Shop Alpha", seq: dbCalls };
    };

    const [a, b, c] = await Promise.all([
      getOrSet(["shop:s1"], "profile", 60, fetcher),
      getOrSet(["shop:s1"], "profile", 60, fetcher),
      getOrSet(["shop:s1"], "profile", 60, fetcher),
    ]);

    assert.equal(dbCalls, 1, "Singleflight should coalesce concurrent misses");
    assert.equal(a.value.seq, 1);
    assert.equal(b.value.seq, 1);
    assert.equal(c.value.seq, 1);

    const warm = await getOrSet(["shop:s1"], "profile", 60, fetcher);
    assert.equal(warm.cacheStatus, "HIT");
    assert.equal(dbCalls, 1);

    await invalidateShopCache("s1");
    const afterInvalidation = await getOrSet(["shop:s1"], "profile", 60, fetcher);
    assert.equal(afterInvalidation.cacheStatus, "MISS");
    assert.equal(afterInvalidation.value.seq, 2);
  });

  test("3. Pagination clamps limits safely and emits cursor + offset metadata", () => {
    const parsed = parsePagination({ page: "0", limit: "999" });
    assert.equal(parsed.page, 1);
    assert.equal(parsed.limit, 100);

    const meta = buildPaginationMeta({
      page: 2,
      limit: 20,
      total: 55,
      items: [{ id: "item_40" }],
    });
    assert.equal(meta.totalPages, 3);
    assert.equal(meta.hasNextPage, true);
    assert.equal(meta.hasPrevPage, true);
    assert.ok(meta.nextCursor);
  });

  test("4. Image optimization converts PNG buffer to stripped WebP variants & checks magic bytes", async () => {
    const pngBuffer = await sharp({
      create: { width: 900, height: 600, channels: 4, background: { r: 37, g: 99, b: 235, alpha: 1 } },
    })
      .png()
      .toBuffer();

    assert.equal(detectImageMime(pngBuffer), "image/png");
    assert.equal(detectImageMime(Buffer.from("not-an-image")), null);

    const out = await convertToWebpVariants(pngBuffer);
    assert.equal(detectImageMime(out.primary), "image/webp");
    assert.equal(detectImageMime(out.thumbnail), "image/webp");
    assert.ok(out.width <= 800);
    assert.ok(out.thumbnail.length > 0);
  });

  // --- SECURE: Argon2id, RBAC, SQLi/Zod, Rate limiting, Secure cookies & CSRF ---
  test("5. Argon2id hashes new passwords and transparently upgrades legacy bcrypt hashes", async () => {
    const plain = "StrongShopPass!2026";
    const argonHash = await hashPassword(plain);
    assert.ok(argonHash.startsWith("$argon2id$"), "Hash must use Argon2id");
    const okArgon = await verifyPassword(plain, argonHash);
    assert.deepEqual(okArgon, { valid: true, needsRehash: false });

    const badArgon = await verifyPassword("wrong", argonHash);
    assert.deepEqual(badArgon, { valid: false, needsRehash: false });

    const legacyHash = await bcrypt.hash(plain, 4);
    assert.equal(isLegacyBcryptHash(legacyHash), true);
    const okLegacy = await verifyPassword(plain, legacyHash);
    assert.deepEqual(okLegacy, { valid: true, needsRehash: true });
  });

  test("6. RBAC blocks customers, role-less JWTs, and cross-shop vendors from verify-payment", async () => {
    const app = createApp();
    const customerToken = signAccessToken({ id: mockCustomer.id, role: "CUSTOMER" }).token;
    const otherVendorToken = signAccessToken({ id: mockVendorOther.id, role: "VENDOR" }).token;
    const rolelessToken = jwt.sign({ id: mockVendor.id }, getEnv().jwtSecret, { algorithm: "HS256" });

    // Customer MUST be forbidden (403) from verifying UPI payments!
    const rCust = await request(app)
      .post("/api/orders/order_1/verify-payment")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ providerTransactionId: "UTR123456789" });
    assert.equal(rCust.status, 403);

    // Role-less JWT MUST be rejected (401)
    const rRoleless = await request(app)
      .post("/api/orders/order_1/verify-payment")
      .set("Authorization", `Bearer ${rolelessToken}`)
      .send({});
    assert.equal(rRoleless.status, 401);

    // Vendor owning a DIFFERENT shop MUST be forbidden (403)
    const rOtherVendor = await request(app)
      .post("/api/orders/order_1/verify-payment")
      .set("Authorization", `Bearer ${otherVendorToken}`)
      .send({ providerTransactionId: "UTR123456789" });
    assert.equal(rOtherVendor.status, 403);

    // Vendor token cannot access Admin ops endpoint
    const rAdminOps = await request(app)
      .get("/api/admin/ops")
      .set("Authorization", `Bearer ${otherVendorToken}`);
    assert.equal(rAdminOps.status, 403);

    // Admin token CAN access Admin ops endpoint
    const adminToken = signAccessToken({ id: mockAdmin.id, role: "ADMIN" }).token;
    const rAdminOk = await request(app)
      .get("/api/admin/ops")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(rAdminOk.status, 200);
    assert.equal(rAdminOk.body.success, true);
    assert.ok(typeof rAdminOk.body.data.latency.p95Ms === "number");
  });

  test("7. Zod validation rejects SQLi-like malformed IDs and out-of-range coordinates", async () => {
    const app = createApp();
    const res = await request(app).get("/api/shops/public/shop1'%20OR%201=1;--");
    assert.equal(res.status, 400);
    assert.equal(res.body.code, "VALIDATION_ERROR");

    const geoRes = await request(app).get("/api/shops/reverse-geocode?lat=999&lng=0");
    assert.equal(geoRes.status, 400);
  });

  test("8. Rate limiter returns 429 with RateLimit-* and Retry-After headers", async () => {
    const miniApp = express();
    miniApp.use(
      createRateLimiter({
        name: "test-burst",
        windowMs: 10_000,
        maxRequests: 2,
      })
    );
    miniApp.get("/ping", (req, res) => res.json({ ok: true }));

    const r1 = await request(miniApp).get("/ping");
    const r2 = await request(miniApp).get("/ping");
    const r3 = await request(miniApp).get("/ping");

    assert.equal(r1.status, 200);
    assert.equal(r1.headers["ratelimit-limit"], "2");
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.ok(r3.headers["retry-after"]);
  });

  test("9. CSRF double-submit blocks cookie-authenticated mutations without matching header", async () => {
    const app = createApp();
    const adminToken = signAccessToken({ id: mockAdmin.id, role: "ADMIN" }).token;

    // Cookie-authenticated mutation WITHOUT X-CSRF-Token must fail 403
    const blocked = await request(app)
      .patch("/api/admin/reports/rep_123")
      .set("Cookie", [`shopflow_admin_access=${adminToken}`, "shopflow_csrf=csrf_token_1234567890123456789012"])
      .send({ status: "RESOLVED" });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, "CSRF_TOKEN_INVALID");

    // CSRF endpoint sets readable cookie
    const csrfRes = await request(app).get("/api/auth/csrf");
    assert.equal(csrfRes.status, 200);
    assert.ok(csrfRes.body.csrfToken);
    assert.ok(csrfRes.headers["set-cookie"]?.[0].includes("shopflow_csrf="));
  });

  test("10. Refresh-token reuse detection revokes token family & access JTI revocation works", async () => {
    const { token: accessToken, jti } = signAccessToken({ id: "u1", role: "CUSTOMER" });
    assert.equal(await isAccessTokenRevoked(jti), false);
    await revokeAccessToken(jti, 60);
    assert.equal(await isAccessTokenRevoked(jti), true);
    assert.equal(verifyAccessToken(accessToken).jti, jti);

    const rt1 = signRefreshToken({ id: "u1", role: "CUSTOMER" });
    await storeRefreshToken({ token: rt1.token, familyId: rt1.familyId, userId: "u1", role: "CUSTOMER", ttlSeconds: 60 });
    const first = await consumeRefreshToken(rt1.token);
    assert.equal(first.valid, true);

    // Replay of consumed refresh token triggers reuse detection
    const replay = await consumeRefreshToken(rt1.token);
    assert.equal(replay.valid, false);
    assert.equal(replay.reason, "REUSED");
  });

  // --- SCALABLE & RELIABLE: Circuit breakers, Idempotency, Job queue, Timeouts, Metrics ---
  test("11. Circuit breaker transitions CLOSED -> OPEN -> HALF_OPEN -> CLOSED", async () => {
    const cb = new CircuitBreaker("test-svc", {
      failureThreshold: 2,
      resetTimeoutMs: 40,
      halfOpenMaxCalls: 1,
      timeoutMs: 200,
    });

    await assert.rejects(() => cb.execute(async () => { throw new Error("boom 1"); }));
    assert.equal(cb.state, STATES.CLOSED);
    await assert.rejects(() => cb.execute(async () => { throw new Error("boom 2"); }));
    assert.equal(cb.state, STATES.OPEN);

    // Short-circuits immediately while OPEN
    await assert.rejects(() => cb.execute(async () => "ok"), CircuitOpenError);

    // Cooldown -> HALF_OPEN -> CLOSED on success
    await new Promise((r) => setTimeout(r, 55));
    const recovered = await cb.execute(async () => "healthy");
    assert.equal(recovered, "healthy");
    assert.equal(cb.state, STATES.CLOSED);
  });

  test("12. Idempotency replays identical requests and rejects payload mismatches with 422", async () => {
    const miniApp = express();
    miniApp.use(express.json());
    let executions = 0;
    miniApp.post("/charge", idempotency(), (req, res) => {
      executions += 1;
      res.status(201).json({ chargeId: `chg_${executions}`, amount: req.body.amount });
    });

    const key = "idem-test-key-0001";
    const first = await request(miniApp).post("/charge").set("Idempotency-Key", key).send({ amount: 500 });
    assert.equal(first.status, 201);
    assert.equal(executions, 1);

    const replay = await request(miniApp).post("/charge").set("Idempotency-Key", key).send({ amount: 500 });
    assert.equal(replay.status, 201);
    assert.equal(replay.headers["x-idempotency-replayed"], "true");
    assert.deepEqual(replay.body, first.body);
    assert.equal(executions, 1);

    const mismatch = await request(miniApp).post("/charge").set("Idempotency-Key", key).send({ amount: 999 });
    assert.equal(mismatch.status, 422);
    assert.equal(mismatch.body.code, "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH");
  });

  test("13. Job queue retries failing jobs with backoff and moves exhausted jobs to DLQ", async () => {
    let attempts = 0;
    registerJobHandler("flaky-job", async () => {
      attempts += 1;
      throw new Error(`fail #${attempts}`);
    });
    await enqueueJob("flaky-job", { orderId: "o1" }, { attempts: 2, backoffMs: 15 });
    await new Promise((r) => setTimeout(r, 120));

    assert.equal(attempts, 2);
    const dlq = getFallbackDlqForTests();
    assert.equal(dlq.length, 1);
    assert.equal(dlq[0].name, "flaky-job");
  });

  test("14. Request timeout middleware enforces 504 budget and health headers include Server-Timing & X-Request-Id", async () => {
    const slowApp = express();
    slowApp.use(requestTimeout(40));
    slowApp.get("/slow", async (req, res) => {
      await new Promise((r) => setTimeout(r, 120));
      res.json({ late: true });
    });

    const slowRes = await request(slowApp).get("/slow");
    assert.equal(slowRes.status, 504);
    assert.equal(slowRes.body.code, "REQUEST_TIMEOUT");

    const app = createApp();
    const health = await request(app).get("/health");
    assert.equal(health.status, 200);
    assert.ok(health.headers["x-request-id"]);
    assert.ok(health.headers["x-instance-id"]);
    assert.match(health.headers["server-timing"] || "", /app;dur=/);
    assert.equal(health.headers["x-content-type-options"], "nosniff");

    const ready = await request(app).get("/ready");
    assert.equal(ready.status, 200);
  });

  test("15. p95/p99 latency percentile math is exact", () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.equal(computePercentile(values, 50), 50);
    assert.equal(computePercentile(values, 95), 95);
    assert.equal(computePercentile(values, 99), 99);
    assert.equal(computePercentile([], 95), 0);
  });

  test("16. Prod env accepts existing 23-char JWT_SECRET without crashing and derives 256-bit refresh secret", () => {
    const { loadEnv } = require("../config/env");
    const prevEnv = { ...process.env };
    try {
      process.env.NODE_ENV = "production";
      process.env.DATABASE_URL = "postgresql://u:p@localhost:5432/shopflow";
      process.env.JWT_SECRET = "existing_23_char_secret"; // exact length of deployed secret
      delete process.env.JWT_REFRESH_SECRET;
      const loaded = loadEnv();
      assert.equal(loaded.isProd, true);
      assert.equal(loaded.jwtSecret, "existing_23_char_secret");
      assert.equal(loaded.jwtRefreshSecret.length, 64);
      assert.equal(loaded.showDemoOtp, true);

      process.env.SHOW_DEMO_OTP = "false";
      assert.equal(loadEnv().showDemoOtp, false);
    } finally {
      process.env = prevEnv;
      resetEnvCache();
    }
  });

  test("17. Lightweight /ping responds 200 without querying DB and CSRF permits cross-origin Bearer from allowlisted origin", async () => {
    const originalQueryRaw = prisma.$queryRaw;
    const originalReportUpdate = prisma.report.update;
    prisma.$queryRaw = async () => {
      throw new Error("DB temporarily waking up");
    };
    prisma.report.update = async ({ where, data }) => ({ id: where.id, ...data });
    try {
      const app = createApp();
      const ping = await request(app).get("/ping");
      assert.equal(ping.status, 200);
      assert.equal(ping.body.status, "ok");

      const adminToken = signAccessToken({ id: mockAdmin.id, role: "ADMIN" }).token;
      // Cross-origin Vercel request with Bearer header succeeds even when cookie is unreadable
      const okBearer = await request(app)
        .patch("/api/admin/reports/rep_123")
        .set("Origin", "https://shoppingflow.vercel.app")
        .set("Cookie", [`shopflow_admin_access=${adminToken}`])
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "RESOLVED" });
      assert.equal(okBearer.status, 200);
      assert.notEqual(okBearer.body?.code, "CSRF_TOKEN_INVALID");
      assert.notEqual(okBearer.body?.code, "CSRF_ORIGIN_MISMATCH");

      // Disallowed Origin is still blocked (by CORS or CSRF origin guard)
      const badOrigin = await request(app)
        .patch("/api/admin/reports/rep_123")
        .set("Origin", "https://evil.example.com")
        .set("Cookie", [`shopflow_admin_access=${adminToken}`])
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "RESOLVED" });
      assert.equal(badOrigin.status, 403);
    } finally {
      prisma.$queryRaw = originalQueryRaw;
      prisma.report.update = originalReportUpdate;
    }
  });
});
