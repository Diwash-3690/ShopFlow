const crypto = require("crypto");
const prisma = require("../config/prisma");
const { getEnv } = require("../config/env");
const { getChildLogger } = require("../utils/logger");
const { enqueueJob } = require("../queues/jobQueue");

const log = getChildLogger("otp-service");

const OTP_EXPIRY_MINUTES = 10;
const VERIFICATION_VALIDITY_MINUTES = 15;

const hashOtp = (code) => {
  return crypto.createHash("sha256").update(String(code).trim()).digest("hex");
};

const safeHashEqual = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

// CSPRNG 6-digit OTP (replaces insecure Math.random)
const generateCode = () => {
  return String(crypto.randomInt(100000, 1000000));
};

const generateAndSendOtp = async ({ mobile, purpose }) => {
  const env = getEnv();
  const code = generateCode();
  const codeHash = hashOtp(code);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.otpVerification.deleteMany({
    where: {
      mobile,
      purpose,
      verifiedAt: null,
    },
  });

  await prisma.otpVerification.create({
    data: {
      mobile,
      purpose,
      codeHash,
      expiresAt,
    },
  });

  // Offload SMS delivery to background queue (never blocks request thread)
  await enqueueJob("otp.deliver", {
    channel: "sms",
    destination: mobile,
    purpose,
  }).catch(() => {});

  if (!env.isProd) {
    log.debug(
      { mobile: `******${String(mobile).slice(-4)}`, purpose, expiresInMin: OTP_EXPIRY_MINUTES },
      "OTP generated (dev mode)"
    );
  } else {
    log.info(
      { mobile: `******${String(mobile).slice(-4)}`, purpose, expiresInMin: OTP_EXPIRY_MINUTES },
      "OTP generated and queued for delivery"
    );
  }

  const response = {
    success: true,
    message: env.showDemoOtp
      ? "OTP generated (no SMS provider configured; use the on-screen helper code)"
      : "OTP sent successfully",
  };
  // Only suppress devCode once a real OTP provider is configured or SHOW_DEMO_OTP=false
  if (env.showDemoOtp) {
    response.devCode = code;
    response.deliveryMode = "demo";
  }
  return response;
};

const verifyOtp = async ({ mobile, purpose, code }) => {
  if (!code || typeof code !== "string") {
    return { success: false, message: "OTP code is required" };
  }

  const codeHash = hashOtp(code);
  const now = new Date();

  const record = await prisma.otpVerification.findFirst({
    where: {
      mobile,
      purpose,
      verifiedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record || !safeHashEqual(record.codeHash, codeHash)) {
    return { success: false, message: "Invalid or expired OTP code" };
  }

  await prisma.otpVerification.update({
    where: { id: record.id },
    data: { verifiedAt: now },
  });

  return { success: true, message: "OTP verified successfully" };
};

const hasValidVerification = async ({ mobile, purpose }) => {
  const cutoff = new Date(Date.now() - VERIFICATION_VALIDITY_MINUTES * 60 * 1000);

  const record = await prisma.otpVerification.findFirst({
    where: {
      mobile,
      purpose,
      verifiedAt: { gte: cutoff },
    },
    orderBy: { verifiedAt: "desc" },
  });

  return !!record;
};

const consumeVerification = async ({ mobile, purpose }) => {
  await prisma.otpVerification.deleteMany({
    where: { mobile, purpose },
  });
};

const generateAndSendEmailOtp = async ({ email, mobile, purpose = "EMAIL_VERIFICATION" }) => {
  const env = getEnv();
  const cleanEmail = email.trim().toLowerCase();
  const code = generateCode();
  const codeHash = hashOtp(code);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.otpVerification.deleteMany({
    where: { email: cleanEmail, purpose, verifiedAt: null },
  });

  await prisma.otpVerification.create({
    data: {
      mobile: mobile ? mobile.trim() : "EMAIL_USER",
      email: cleanEmail,
      purpose,
      codeHash,
      expiresAt,
    },
  });

  await enqueueJob("otp.deliver", {
    channel: "email",
    destination: cleanEmail,
    purpose,
  }).catch(() => {});

  log.info(
    { email: cleanEmail.replace(/^(..).+(@.+)$/, "$1***$2"), purpose },
    "Email OTP generated and queued for delivery"
  );

  const response = {
    success: true,
    message: env.showDemoOtp
      ? `Verification code generated for ${cleanEmail} (no email provider configured; use helper code)`
      : `Verification code sent to ${cleanEmail}`,
  };
  if (env.showDemoOtp) {
    response.devCode = code;
    response.deliveryMode = "demo";
  }
  return response;
};

const verifyEmailOtp = async ({ email, code, purpose = "EMAIL_VERIFICATION" }) => {
  if (!code || typeof code !== "string") {
    return { success: false, message: "Verification code is required" };
  }

  const cleanEmail = email.trim().toLowerCase();
  const codeHash = hashOtp(code);
  const now = new Date();

  const record = await prisma.otpVerification.findFirst({
    where: {
      email: cleanEmail,
      purpose,
      verifiedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record || !safeHashEqual(record.codeHash, codeHash)) {
    return { success: false, message: "Invalid or expired verification code" };
  }

  await prisma.otpVerification.update({
    where: { id: record.id },
    data: { verifiedAt: now },
  });

  return { success: true, message: "Email verified successfully" };
};

module.exports = {
  generateAndSendOtp,
  verifyOtp,
  hasValidVerification,
  consumeVerification,
  generateAndSendEmailOtp,
  verifyEmailOtp,
};
