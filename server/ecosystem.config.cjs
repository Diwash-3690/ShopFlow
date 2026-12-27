module.exports = {
  apps: [
    {
      name: "shopflow-api",
      script: "./index.js",
      instances: "max",
      exec_mode: "cluster",
      max_memory_restart: "512M",
      kill_timeout: 15000,
      wait_ready: false,
      env: {
        NODE_ENV: "production",
        PORT: 5000,
        DISABLE_INLINE_WORKER: "true",
      },
    },
    {
      name: "shopflow-worker",
      script: "./workers/backgroundWorker.js",
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "384M",
      kill_timeout: 15000,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
