const { Router } = require("express");
const transactionController = require("../controllers/transaction.controller.js");
const  authMiddleware  = require("../middlewares/auth.middleware.js");
const transactionRoutes = Router();


/**
 * - POST /api/transaction
 * - Create a new transaction
 */

transactionRoutes.post("/", authMiddleware.authMiddleware,transactionController.createTransaction);

/**
 * - POST /api/transaction/system/initial-funds
 * - create initial funds transaction from system user
 */
transactionRoutes.post("/system/initial-funds", authMiddleware.authSystemUserMiddleware, transactionController.createInitialFundsTransaction);

module.exports = transactionRoutes