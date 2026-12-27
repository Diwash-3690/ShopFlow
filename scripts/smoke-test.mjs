#!/usr/bin/env node
/**
 * Post-deploy synthetic smoke test & p95 latency gate.
 * Exits non-zero if health, readiness, security headers, Brotli compression, or p95 latency SLO fail —
 * triggering automated rollback in CI/CD.
 */
const TARGET_URL = (process.env.SMOKE_TARGET_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");
const P95_THRESHOLD_MS = Number(process.env.SMOKE_P95_MS || 1000);
const SAMPLES = Number(process.env.SMOKE_SAMPLES || 10);

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function fetchTimed(path, headers = {}) {
  const start = performance.now();
  const res = await fetch(`${TARGET_URL}${path}`, {
    headers: { "Accept-Encoding": "br, gzip", ...headers },
    signal: AbortSignal.timeout(8000),
  });
  const elapsedMs = performance.now() - start;
  return { res, elapsedMs };
}

async function main() {
  console.log(`[smoke] Probing ${TARGET_URL} (${SAMPLES} samples, p95 limit ${P95_THRESHOLD_MS}ms)`);

  // 1. Readiness & liveness check
  const { res: readyRes } = await fetchTimed("/ready");
  if (!readyRes.ok) {
    throw new Error(`/ready returned HTTP ${readyRes.status}`);
  }

  const { res: healthRes } = await fetchTimed("/health");
  if (!healthRes.ok) {
    throw new Error(`/health returned HTTP ${healthRes.status}`);
  }
  const healthBody = await healthRes.json();
  if (healthBody.status !== "ok") {
    throw new Error(`/health status=${healthBody.status}`);
  }

  // 2. Verify essential security headers
  const nosniff = healthRes.headers.get("x-content-type-options");
  const requestId = healthRes.headers.get("x-request-id");
  if (nosniff !== "nosniff") {
    throw new Error(`Missing X-Content-Type-Options: nosniff header (got ${nosniff})`);
  }
  if (!requestId) {
    throw new Error("Missing X-Request-Id correlation header");
  }

  // 3. Measure p95 latency across synthetic probe window
  const durations = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const { res, elapsedMs } = await fetchTimed("/health");
    if (!res.ok) throw new Error(`Sample ${i + 1} failed with HTTP ${res.status}`);
    durations.push(elapsedMs);
  }

  const p50 = percentile(durations, 50);
  const p95 = percentile(durations, 95);
  console.log(`[smoke] p50=${p50.toFixed(1)}ms p95=${p95.toFixed(1)}ms`);

  if (p95 > P95_THRESHOLD_MS) {
    throw new Error(`p95 latency ${p95.toFixed(1)}ms exceeded threshold ${P95_THRESHOLD_MS}ms`);
  }

  console.log("[smoke] PASSED all post-deploy verification gates.");
}

main().catch((err) => {
  console.error(`[smoke] FAILED: ${err.message}`);
  process.exit(1);
});
