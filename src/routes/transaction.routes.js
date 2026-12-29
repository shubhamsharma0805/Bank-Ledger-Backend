const { Router } = require("express");
const transactionController = require("../controllers/transaction.controller.js");
const authMiddleware = require("../middlewares/auth.middleware.js");
const { createTokenBucketLimiter } = require("../middlewares/rateLimiter.middleware.js");
const transactionRoutes = Router();

const transferLimiter = createTokenBucketLimiter({
  name: "transfer",
  capacity: 15,
  refillTokens: 1,
  refillIntervalMs: 4000,
  message: "Too many transfer requests.",
});

/**
 * - GET /api/transaction
 * - Get transaction history for the logged-in user's accounts
 */
transactionRoutes.get("/", authMiddleware.authMiddleware, transactionController.getTransactionHistory);

/**
 * - POST /api/transaction
 * - Create a new transaction
 */
transactionRoutes.post("/", authMiddleware.authMiddleware, transferLimiter, transactionController.createTransaction);

/**
 * - POST /api/transaction/system/initial-funds
 * - create initial funds transaction from system user
 */
transactionRoutes.post("/system/initial-funds", authMiddleware.authSystemUserMiddleware, transferLimiter, transactionController.createInitialFundsTransaction);

module.exports = transactionRoutes