const { Pool } = require("pg");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { getEnv } = require("./env");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("db");
const env = getEnv();

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX || 15),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
  // Client-side query timeout (avoids sending startup `statement_timeout` rejected by PgBouncer/pooled hosts)
  query_timeout: env.DB_STATEMENT_TIMEOUT_MS,
});

pool.on("error", (err) => {
  log.error({ err: err.message }, "Unexpected PostgreSQL pool error");
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function closeDatabase() {
  try {
    await prisma.$disconnect();
  } catch {
    // ignore
  }
  try {
    await pool.end();
  } catch {
    // ignore
  }
}

module.exports = prisma;
module.exports.prisma = prisma;
module.exports.pool = pool;
module.exports.closeDatabase = closeDatabase;
