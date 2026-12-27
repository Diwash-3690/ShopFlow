const express = require("express");
const router = express.Router();

const vendorAuth = require("../controllers/vendorAuthController");
const customerAuth = require("../controllers/customerAuthController");
const sessionController = require("../controllers/sessionController");
const { protectVendor, protectCustomer } = require("../middleware/authMiddleware");
const { otpLimiter, authLimiter } = require("../middleware/rateLimiter");

// Session, CSRF & Token Rotation Routes
router.get("/csrf", sessionController.getCsrfToken);
router.post("/refresh", authLimiter, sessionController.refreshSession);
router.post("/logout", sessionController.logoutSession);

// Vendor Authentication Routes
router.post("/vendor/send-otp", otpLimiter, vendorAuth.sendOtp);
router.post("/vendor/verify-otp", authLimiter, vendorAuth.verifyOtp);
router.post("/vendor/register", authLimiter, vendorAuth.register);
router.post("/vendor/login", authLimiter, vendorAuth.login);
router.post("/vendor/reset-password", authLimiter, vendorAuth.resetPassword);
router.get("/vendor/me", protectVendor, vendorAuth.getMe);
router.put("/vendor/profile", protectVendor, vendorAuth.updateProfile);
router.put("/vendor/change-password", protectVendor, authLimiter, vendorAuth.changePassword);
router.delete("/vendor/profile", protectVendor, authLimiter, vendorAuth.deleteAccount);
router.post("/vendor/send-email-otp", protectVendor, otpLimiter, vendorAuth.sendEmailVerificationOtp);
router.post("/vendor/verify-email-otp", protectVendor, authLimiter, vendorAuth.verifyEmailOtp);
router.post("/vendor/send-phone-otp", protectVendor, otpLimiter, vendorAuth.sendPhoneChangeOtp);
router.post("/vendor/verify-phone-otp", protectVendor, authLimiter, vendorAuth.verifyPhoneChangeOtp);
router.post("/vendor/send-mobile-verify-otp", otpLimiter, vendorAuth.sendMobileVerificationOtp);
router.post("/vendor/verify-mobile-verify-otp", authLimiter, vendorAuth.verifyMobileVerificationOtp);

// Customer Authentication Routes
router.post("/customer/send-otp", otpLimiter, customerAuth.sendOtp);
router.post("/customer/verify-otp", authLimiter, customerAuth.verifyOtp);
router.post("/customer/register", authLimiter, customerAuth.register);
router.post("/customer/login", authLimiter, customerAuth.login);
router.post("/customer/reset-password", authLimiter, customerAuth.resetPassword);
router.get("/customer/me", protectCustomer, customerAuth.getMe);
router.put("/customer/profile", protectCustomer, customerAuth.updateProfile);
router.put("/customer/change-password", protectCustomer, authLimiter, customerAuth.changePassword);
router.delete("/customer/profile", protectCustomer, authLimiter, customerAuth.deleteAccount);
router.post("/customer/send-email-otp", protectCustomer, otpLimiter, customerAuth.sendEmailVerificationOtp);
router.post("/customer/verify-email-otp", protectCustomer, authLimiter, customerAuth.verifyEmailOtp);
router.post("/customer/send-phone-otp", protectCustomer, otpLimiter, customerAuth.sendPhoneChangeOtp);
router.post("/customer/verify-phone-otp", protectCustomer, authLimiter, customerAuth.verifyPhoneChangeOtp);
router.post("/customer/send-mobile-verify-otp", otpLimiter, customerAuth.sendMobileVerificationOtp);
router.post("/customer/verify-mobile-verify-otp", authLimiter, customerAuth.verifyMobileVerificationOtp);

module.exports = router;
