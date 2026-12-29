const express = require("express")
const authController = require("../controllers/auth.controller")
const authMiddleware = require("../middlewares/auth.middleware")
const { createTokenBucketLimiter } = require("../middlewares/rateLimiter.middleware")
const router = express.Router()

const authLimiter = createTokenBucketLimiter({
  name: "auth",
  capacity: 10,
  refillTokens: 1,
  refillIntervalMs: 6000,
  message: "Too many sign-in attempts.",
})

const pinLimiter = createTokenBucketLimiter({
  name: "pin",
  capacity: 8,
  refillTokens: 1,
  refillIntervalMs: 10000,
  message: "Too many PIN requests.",
})

/* POST /api/auth/register */
router.post("/register", authLimiter, authController.userRegisterController)

/* POST /api/auth/login */
router.post("/login", authLimiter, authController.userLoginController)


/**
 * - POST /api/auth/logout
 * - Logout the user and blacklist the token
 * - protected Route
 */
router.post("/logout", authController.userLogoutController)

/**
 * - Security PIN routes (balance unlock & transfer confirmation)
 */
router.get("/pin/status", authMiddleware.authMiddleware, authController.getPinStatusController)
router.post("/pin/set", authMiddleware.authMiddleware, pinLimiter, authController.setPinController)
router.post("/pin/verify", authMiddleware.authMiddleware, pinLimiter, authController.verifyPinController)


module.exports = router