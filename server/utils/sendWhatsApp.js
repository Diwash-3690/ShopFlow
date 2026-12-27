const { getCircuitBreaker } = require("../utils/circuitBreaker");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("whatsapp");

const whatsappBreaker = getCircuitBreaker("whatsapp-provider", {
  failureThreshold: 3,
  resetTimeoutMs: 20_000,
  timeoutMs: 4_000,
});

const sendWhatsApp = async (mobile, pdfRef) => {
  return whatsappBreaker.execute(
    async () => {
      const masked = mobile ? `******${String(mobile).slice(-4)}` : "unknown";
      log.info({ recipient: masked, invoiceRef: pdfRef }, "Dispatched WhatsApp bill notification");
      return { success: true };
    },
    (err) => {
      log.warn({ err: err.message }, "WhatsApp dispatch deferred (circuit breaker fallback)");
      return { success: false, deferred: true, message: err.message };
    }
  );
};

module.exports = sendWhatsApp;
