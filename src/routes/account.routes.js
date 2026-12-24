const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const accountController = require("../controllers/account.controller")

const router = express.Router()


/**
 * - POST /api/accounts/
 * - Create a new account
 * - protected Route
 */

router.post("/", authMiddleware.authMiddleware, accountController.createAccountController )

/**
 * - GET /api/accounts/
 * - Get all accounts of the logged-in user
 * - protected Route
 */
router.get("/", authMiddleware.authMiddleware, accountController.getUserAccountsController )

module.exports = router