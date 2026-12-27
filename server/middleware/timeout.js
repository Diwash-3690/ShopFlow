const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("timeout");

/**
 * Per-route request timeout middleware returning 504 Gateway Timeout
 * when a handler fails to finish within `timeoutMs`.
 */
function requestTimeout(timeoutMs = 15000) {
  return (req, res, next) => {
    let timedOut = false;

    // Guard downstream code from writing after timeout
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (timedOut || res.headersSent) return res;
      return originalJson(body);
    };

    const timer = setTimeout(() => {
      if (res.headersSent || res.writableEnded) return;
      timedOut = true;
      req.timedOut = true;

      log.warn(
        {
          requestId: req.id,
          method: req.method,
          url: req.originalUrl || req.url,
          timeoutMs,
        },
        "Request exceeded timeout budget"
      );

      res.status(504);
      originalJson({
        success: false,
        code: "REQUEST_TIMEOUT",
        message: `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`,
        requestId: req.id,
      });
    }, timeoutMs);

    if (timer.unref) timer.unref();

    const clear = () => clearTimeout(timer);
    res.on("finish", clear);
    res.on("close", clear);

    next();
  };
}

/**
 * Wrap any outbound promise with a hard timeout error.
 */
async function withTimeout(promise, ms, label = "operation") {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${ms}ms`);
          err.code = "ETIMEDOUT";
          err.status = 504;
          reject(err);
        }, ms);
        if (timer.unref) timer.unref();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  requestTimeout,
  withTimeout,
};
