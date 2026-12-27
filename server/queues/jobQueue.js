const crypto = require("crypto");
const { Queue, Worker } = require("bullmq");
const { createRedisConnection, isRedisReady } = require("../config/redis");
const { getEnv } = require("../config/env");
const { getChildLogger } = require("../utils/logger");
const { queueJobsTotal } = require("../telemetry/metrics");
const { withSpan } = require("../telemetry/tracing");

const log = getChildLogger("job-queue");

const QUEUE_NAME = "shopflow-jobs";
const MAX_LOCAL_DLQ = 200;

const handlers = new Map();
let bullQueue = null;
let bullWorker = null;
let bullConn = null;
let bullWorkerConn = null;

// Bounded in-process async queue fallback when Redis is absent
const fallbackState = {
  pending: [],
  activeCount: 0,
  concurrency: 4,
  completedCount: 0,
  failedCount: 0,
  retriedCount: 0,
  dlq: [],
  draining: false,
};

function registerJobHandler(jobName, handlerFn) {
  handlers.set(jobName, handlerFn);
}

function initQueue({ startWorker = false } = {}) {
  const env = getEnv();
  if (!env.REDIS_URL || env.isTest) {
    return null;
  }

  try {
    if (!bullQueue) {
      bullConn = createRedisConnection({ purpose: "bullmq-queue", forBullMQ: true });
      bullQueue = new Queue(QUEUE_NAME, {
        connection: bullConn,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 1000,
          },
          removeOnComplete: { count: 500, age: 24 * 3600 },
          removeOnFail: { count: 200, age: 7 * 24 * 3600 },
        },
      });
      log.info({ queue: QUEUE_NAME }, "BullMQ queue initialized");
    }

    if (startWorker && !bullWorker) {
      bullWorkerConn = createRedisConnection({ purpose: "bullmq-worker", forBullMQ: true });
      bullWorker = new Worker(
        QUEUE_NAME,
        async (job) => {
          const handler = handlers.get(job.name);
          if (!handler) {
            throw new Error(`No handler registered for job "${job.name}"`);
          }
          return withSpan("queue.process", { "job.name": job.name, "job.id": job.id }, () =>
            handler(job.data, { id: job.id, attempt: job.attemptsMade + 1 })
          );
        },
        {
          connection: bullWorkerConn,
          concurrency: 5,
        }
      );

      bullWorker.on("completed", (job) => {
        queueJobsTotal.inc({ job: job.name, outcome: "completed" });
        log.debug({ job: job.name, id: job.id }, "Background job completed");
      });

      bullWorker.on("failed", (job, err) => {
        const isFinal = job && job.attemptsMade >= (job.opts?.attempts || 3);
        queueJobsTotal.inc({ job: job?.name || "unknown", outcome: isFinal ? "dlq" : "retry" });
        log.error(
          { job: job?.name, id: job?.id, attemptsMade: job?.attemptsMade, err: err.message },
          isFinal ? "Job exhausted retries and moved to failed/DLQ" : "Job failed; scheduled retry"
        );
      });

      log.info({ queue: QUEUE_NAME }, "BullMQ worker started");
    }

    return bullQueue;
  } catch (err) {
    log.warn({ err: err.message }, "BullMQ unavailable; using async fallback queue");
    bullQueue = null;
    return null;
  }
}

async function processFallbackJob(item) {
  fallbackState.activeCount += 1;
  try {
    const handler = handlers.get(item.name);
    if (!handler) throw new Error(`No handler registered for job "${item.name}"`);
    await handler(item.data, { id: item.id, attempt: item.attempts + 1 });
    fallbackState.completedCount += 1;
    queueJobsTotal.inc({ job: item.name, outcome: "completed" });
  } catch (err) {
    item.attempts += 1;
    item.lastError = err?.message || "Unknown job error";
    if (item.attempts < item.maxAttempts) {
      fallbackState.retriedCount += 1;
      queueJobsTotal.inc({ job: item.name, outcome: "retry" });
      const delayMs = item.backoffMs * Math.pow(2, item.attempts - 1);
      const timer = setTimeout(() => {
        fallbackState.pending.push(item);
        drainFallbackQueue();
      }, delayMs);
      if (timer.unref) timer.unref();
    } else {
      fallbackState.failedCount += 1;
      queueJobsTotal.inc({ job: item.name, outcome: "dlq" });
      fallbackState.dlq.push({
        id: item.id,
        name: item.name,
        data: item.data,
        error: item.lastError,
        attempts: item.attempts,
        failedAt: new Date().toISOString(),
      });
      if (fallbackState.dlq.length > MAX_LOCAL_DLQ) {
        fallbackState.dlq.shift();
      }
      log.error({ job: item.name, id: item.id, err: item.lastError }, "Fallback job moved to DLQ");
    }
  } finally {
    fallbackState.activeCount -= 1;
    drainFallbackQueue();
  }
}

function drainFallbackQueue() {
  while (
    fallbackState.activeCount < fallbackState.concurrency &&
    fallbackState.pending.length > 0
  ) {
    const next = fallbackState.pending.shift();
    setImmediate(() => {
      processFallbackJob(next);
    });
  }
}

/**
 * Enqueue heavy background work off the HTTP request thread.
 */
async function enqueueJob(jobName, data = {}, options = {}) {
  const jobId = options.jobId || `${jobName}-${crypto.randomUUID()}`;
  const attempts = options.attempts ?? 3;
  const backoffMs = options.backoffMs ?? 500;

  if (bullQueue && isRedisReady()) {
    try {
      const job = await bullQueue.add(jobName, data, {
        jobId,
        attempts,
        backoff: { type: "exponential", delay: backoffMs },
        priority: options.priority,
      });
      queueJobsTotal.inc({ job: jobName, outcome: "enqueued" });
      return { id: job.id, name: jobName, backend: "bullmq" };
    } catch (err) {
      log.warn({ job: jobName, err: err.message }, "BullMQ enqueue failed; using async fallback");
    }
  }

  // Deduplicate by jobId in local fallback queue
  if (options.jobId && fallbackState.pending.some((j) => j.id === options.jobId)) {
    return { id: options.jobId, name: jobName, backend: "memory-fallback", deduplicated: true };
  }

  fallbackState.pending.push({
    id: jobId,
    name: jobName,
    data,
    attempts: 0,
    maxAttempts: attempts,
    backoffMs,
    createdAt: Date.now(),
  });
  queueJobsTotal.inc({ job: jobName, outcome: "enqueued" });
  drainFallbackQueue();
  return { id: jobId, name: jobName, backend: "memory-fallback" };
}

async function getQueueStatus() {
  if (bullQueue && isRedisReady()) {
    try {
      const counts = await bullQueue.getJobCounts("waiting", "active", "completed", "failed", "delayed");
      return {
        backend: "bullmq",
        queue: QUEUE_NAME,
        ...counts,
      };
    } catch (err) {
      log.warn({ err: err.message }, "Failed to read BullMQ counts");
    }
  }
  return {
    backend: "memory-fallback",
    queue: QUEUE_NAME,
    waiting: fallbackState.pending.length,
    active: fallbackState.activeCount,
    completed: fallbackState.completedCount,
    failed: fallbackState.failedCount,
    retried: fallbackState.retriedCount,
    dlqSize: fallbackState.dlq.length,
  };
}

async function closeQueue() {
  if (bullWorker) {
    await bullWorker.close().catch(() => {});
    bullWorker = null;
  }
  if (bullQueue) {
    await bullQueue.close().catch(() => {});
    bullQueue = null;
  }
  if (bullWorkerConn) {
    await bullWorkerConn.quit().catch(() => bullWorkerConn.disconnect());
    bullWorkerConn = null;
  }
  if (bullConn) {
    await bullConn.quit().catch(() => bullConn.disconnect());
    bullConn = null;
  }
}

function getFallbackDlqForTests() {
  return [...fallbackState.dlq];
}

function resetFallbackQueueForTests() {
  fallbackState.pending = [];
  fallbackState.activeCount = 0;
  fallbackState.completedCount = 0;
  fallbackState.failedCount = 0;
  fallbackState.retriedCount = 0;
  fallbackState.dlq = [];
  handlers.clear();
}

module.exports = {
  QUEUE_NAME,
  registerJobHandler,
  initQueue,
  enqueueJob,
  getQueueStatus,
  closeQueue,
  getFallbackDlqForTests,
  resetFallbackQueueForTests,
};
