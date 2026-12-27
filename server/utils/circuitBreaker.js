const { getChildLogger } = require("./logger");
const { circuitBreakerStateGauge } = require("../telemetry/metrics");

const log = getChildLogger("circuit-breaker");

const STATES = {
  CLOSED: "CLOSED",
  HALF_OPEN: "HALF_OPEN",
  OPEN: "OPEN",
};

const STATE_NUM = {
  CLOSED: 0,
  HALF_OPEN: 1,
  OPEN: 2,
};

class CircuitOpenError extends Error {
  constructor(name, retryAfterMs) {
    super(`Service "${name}" is temporarily unavailable (circuit breaker OPEN)`);
    this.name = "CircuitOpenError";
    this.status = 503;
    this.code = "CIRCUIT_OPEN";
    this.breakerName = name;
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  }
}

class CircuitBreaker {
  constructor(name, options = {}) {
    this.name = name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.failureRateThreshold = options.failureRateThreshold ?? 0.5;
    this.minVolume = options.minVolume ?? 5;
    this.rollingWindowMs = options.rollingWindowMs ?? 30_000;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 15_000;
    this.halfOpenMaxCalls = options.halfOpenMaxCalls ?? 2;
    this.timeoutMs = options.timeoutMs ?? 4_000;

    this.state = STATES.CLOSED;
    this.openedAt = 0;
    this.consecutiveFailures = 0;
    this.halfOpenInFlight = 0;
    this.halfOpenSuccesses = 0;
    this.outcomes = []; // { ts, ok }
    this.totalCalls = 0;
    this.totalFailures = 0;
    this.totalShortCircuits = 0;
    this.lastError = null;

    circuitBreakerStateGauge.set({ name: this.name }, STATE_NUM[this.state]);
  }

  _prune(now = Date.now()) {
    const cutoff = now - this.rollingWindowMs;
    while (this.outcomes.length && this.outcomes[0].ts < cutoff) {
      this.outcomes.shift();
    }
  }

  _transition(nextState, reason) {
    if (this.state === nextState) return;
    const prevState = this.state;
    this.state = nextState;
    if (nextState === STATES.OPEN) {
      this.openedAt = Date.now();
      this.halfOpenInFlight = 0;
      this.halfOpenSuccesses = 0;
    } else if (nextState === STATES.CLOSED) {
      this.consecutiveFailures = 0;
      this.halfOpenInFlight = 0;
      this.halfOpenSuccesses = 0;
      this.outcomes = [];
    } else if (nextState === STATES.HALF_OPEN) {
      this.halfOpenInFlight = 0;
      this.halfOpenSuccesses = 0;
    }
    circuitBreakerStateGauge.set({ name: this.name }, STATE_NUM[this.state]);
    log.warn({ breaker: this.name, from: prevState, to: nextState, reason }, "Circuit breaker transition");
  }

  _recordSuccess() {
    this.outcomes.push({ ts: Date.now(), ok: true });
    this._prune();
    this.consecutiveFailures = 0;

    if (this.state === STATES.HALF_OPEN) {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.halfOpenMaxCalls) {
        this._transition(STATES.CLOSED, "half-open probes succeeded");
      }
    }
  }

  _recordFailure(err) {
    this.totalFailures += 1;
    this.lastError = err?.message || "Unknown error";
    const now = Date.now();
    this.outcomes.push({ ts: now, ok: false });
    this._prune(now);
    this.consecutiveFailures += 1;

    if (this.state === STATES.HALF_OPEN) {
      this._transition(STATES.OPEN, "half-open probe failed");
      return;
    }

    if (this.consecutiveFailures >= this.failureThreshold) {
      this._transition(STATES.OPEN, `consecutive failures reached ${this.consecutiveFailures}`);
      return;
    }

    if (this.outcomes.length >= this.minVolume) {
      const failures = this.outcomes.filter((o) => !o.ok).length;
      const rate = failures / this.outcomes.length;
      if (rate >= this.failureRateThreshold) {
        this._transition(
          STATES.OPEN,
          `failure rate ${(rate * 100).toFixed(1)}% >= ${(this.failureRateThreshold * 100).toFixed(1)}%`
        );
      }
    }
  }

  async execute(fn, fallback = null) {
    this.totalCalls += 1;
    const now = Date.now();

    if (this.state === STATES.OPEN) {
      const elapsed = now - this.openedAt;
      if (elapsed >= this.resetTimeoutMs) {
        this._transition(STATES.HALF_OPEN, "cooldown elapsed");
      } else {
        this.totalShortCircuits += 1;
        const err = new CircuitOpenError(this.name, this.resetTimeoutMs - elapsed);
        if (fallback) return fallback(err);
        throw err;
      }
    }

    if (this.state === STATES.HALF_OPEN) {
      if (this.halfOpenInFlight >= this.halfOpenMaxCalls) {
        this.totalShortCircuits += 1;
        const err = new CircuitOpenError(this.name, 1000);
        if (fallback) return fallback(err);
        throw err;
      }
      this.halfOpenInFlight += 1;
    }

    let timer;
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => fn()),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            const timeoutErr = new Error(`Circuit "${this.name}" call timed out after ${this.timeoutMs}ms`);
            timeoutErr.code = "ETIMEDOUT";
            reject(timeoutErr);
          }, this.timeoutMs);
          if (timer.unref) timer.unref();
        }),
      ]);
      clearTimeout(timer);
      this._recordSuccess();
      return result;
    } catch (err) {
      clearTimeout(timer);
      this._recordFailure(err);
      if (fallback) return fallback(err);
      throw err;
    } finally {
      if (this.state === STATES.HALF_OPEN && this.halfOpenInFlight > 0) {
        this.halfOpenInFlight -= 1;
      }
    }
  }

  getStatus() {
    this._prune();
    const failures = this.outcomes.filter((o) => !o.ok).length;
    return {
      name: this.name,
      state: this.state,
      totalCalls: this.totalCalls,
      totalFailures: this.totalFailures,
      totalShortCircuits: this.totalShortCircuits,
      consecutiveFailures: this.consecutiveFailures,
      windowSampleCount: this.outcomes.length,
      windowFailureRatePct: this.outcomes.length
        ? Number(((failures / this.outcomes.length) * 100).toFixed(1))
        : 0,
      lastError: this.lastError,
      retryAfterMs:
        this.state === STATES.OPEN
          ? Math.max(0, this.resetTimeoutMs - (Date.now() - this.openedAt))
          : 0,
    };
  }
}

const registry = new Map();

function getCircuitBreaker(name, options = {}) {
  if (!registry.has(name)) {
    registry.set(name, new CircuitBreaker(name, options));
  }
  return registry.get(name);
}

function getAllCircuitBreakerStatuses() {
  return Array.from(registry.values()).map((cb) => cb.getStatus());
}

module.exports = {
  CircuitBreaker,
  CircuitOpenError,
  STATES,
  getCircuitBreaker,
  getAllCircuitBreakerStatuses,
};
