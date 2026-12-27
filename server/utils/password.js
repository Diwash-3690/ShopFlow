const argon2 = require("argon2");
const bcrypt = require("bcryptjs");
const { getEnv } = require("../config/env");

// Precomputed dummy Argon2id hash so non-existent account logins take equivalent time
let dummyHashPromise = null;

const getArgon2Options = () => {
  const env = getEnv();
  return {
    type: argon2.argon2id,
    memoryCost: env.ARGON2_MEMORY_COST_KIB,
    timeCost: env.ARGON2_TIME_COST,
    parallelism: env.ARGON2_PARALLELISM,
  };
};

/**
 * Hash a plaintext password using Argon2id (OWASP recommended).
 */
async function hashPassword(plainPassword) {
  if (typeof plainPassword !== "string" || plainPassword.length === 0) {
    throw new Error("Password must be a non-empty string");
  }
  return argon2.hash(plainPassword, getArgon2Options());
}

/**
 * Detect whether a stored hash uses legacy bcrypt ($2a$, $2b$, $2y$).
 */
function isLegacyBcryptHash(storedHash) {
  return typeof storedHash === "string" && /^\$2[aby]\$/.test(storedHash);
}

/**
 * Detect whether an Argon2id hash needs re-hashing due to upgraded parameters.
 */
function needsArgon2Rehash(storedHash) {
  try {
    return argon2.needsRehash(storedHash, getArgon2Options());
  } catch {
    return true;
  }
}

/**
 * Verify a password against Argon2id (primary) or legacy bcrypt (transparent migration).
 * Returns { valid: boolean, needsRehash: boolean }.
 */
async function verifyPassword(plainPassword, storedHash) {
  if (typeof plainPassword !== "string" || !storedHash || typeof storedHash !== "string") {
    return { valid: false, needsRehash: false };
  }

  if (isLegacyBcryptHash(storedHash)) {
    const valid = await bcrypt.compare(plainPassword, storedHash);
    return { valid, needsRehash: valid };
  }

  if (storedHash.startsWith("$argon2")) {
    try {
      const valid = await argon2.verify(storedHash, plainPassword);
      return {
        valid,
        needsRehash: valid && needsArgon2Rehash(storedHash),
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  return { valid: false, needsRehash: false };
}

/**
 * Constant-time mitigation when user does not exist during login to reduce user enumeration timing leak.
 */
async function dummyVerify(plainPassword) {
  try {
    if (!dummyHashPromise) {
      dummyHashPromise = hashPassword("shopflow-dummy-timing-guard-v1");
    }
    const dummyHash = await dummyHashPromise;
    await argon2.verify(dummyHash, typeof plainPassword === "string" ? plainPassword : "");
  } catch {
    // ignore
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  isLegacyBcryptHash,
  needsArgon2Rehash,
  dummyVerify,
  getArgon2Options,
};
