const express = require('express');
const cookieParser = require('cookie-parser');
const morgan = require("morgan")
const { createTokenBucketLimiter } = require("./middlewares/rateLimiter.middleware");

const app = express();

app.use(express.json())
app.use(cookieParser())
app.use(morgan("dev"))
app.use(express.static("public"))

/**
 * - Routes required
 */
const authRouter = require("./routes/auth.routes");
const accountRouter = require("./routes/account.routes")
const transactionRoutes = require("./routes/transaction.routes")

/**
 * - Global API token bucket rate limiter (60 burst, refills 1 token/sec)
 */
const apiLimiter = createTokenBucketLimiter({
  name: "api",
  capacity: 60,
  refillTokens: 1,
  refillIntervalMs: 1000,
  message: "Too many requests to the server.",
});

/**
 * - Use Routes
 */
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api", apiLimiter);
app.use("/api/auth",authRouter)
app.use("/api/accounts", accountRouter)
app.use("/api/transaction",transactionRoutes)


module.exports = app;