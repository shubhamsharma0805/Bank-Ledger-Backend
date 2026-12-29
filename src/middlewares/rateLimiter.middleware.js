/**
 * Token Bucket Rate Limiter Middleware (in-memory, zero external dependencies).
 *
 * Each client key gets a bucket holding up to `capacity` tokens.
 * Tokens refill continuously at `refillTokens` every `refillIntervalMs`.
 * Every incoming request consumes 1 token; when empty, HTTP 429 is returned
 * with Retry-After and X-RateLimit-* headers.
 */
function createTokenBucketLimiter({
  name = "global",
  capacity = 60,
  refillTokens = 1,
  refillIntervalMs = 1000,
  keyGenerator = (req) => req.user?._id?.toString() || req.ip || "unknown",
  message = "Too many requests. Please slow down and try again shortly.",
} = {}) {
  const buckets = new Map();
  const refillRatePerMs = refillTokens / refillIntervalMs;

  // Periodically evict idle full buckets to avoid unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      const elapsed = now - bucket.lastRefill;
      const refilled = bucket.tokens + elapsed * refillRatePerMs;
      if (refilled >= capacity && elapsed > refillIntervalMs * capacity) {
        buckets.delete(key);
      }
    }
  }, 5 * 60 * 1000);

  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return function tokenBucketMiddleware(req, res, next) {
    const now = Date.now();
    const clientKey = `${name}:${keyGenerator(req)}`;

    let bucket = buckets.get(clientKey);
    if (!bucket) {
      bucket = {
        tokens: capacity,
        lastRefill: now,
      };
      buckets.set(clientKey, bucket);
    } else {
      const elapsed = Math.max(0, now - bucket.lastRefill);
      const gained = elapsed * refillRatePerMs;
      if (gained > 0) {
        bucket.tokens = Math.min(capacity, bucket.tokens + gained);
        bucket.lastRefill = now;
      }
    }

    res.setHeader("X-RateLimit-Limit", String(capacity));

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      const remaining = Math.floor(bucket.tokens);
      const resetSeconds = Math.ceil((capacity - bucket.tokens) / (refillRatePerMs * 1000));
      res.setHeader("X-RateLimit-Remaining", String(remaining));
      res.setHeader("X-RateLimit-Reset", String(resetSeconds));
      return next();
    }

    const msUntilNextToken = Math.ceil((1 - bucket.tokens) / refillRatePerMs);
    const retryAfterSeconds = Math.max(1, Math.ceil(msUntilNextToken / 1000));

    res.setHeader("X-RateLimit-Remaining", "0");
    res.setHeader("Retry-After", String(retryAfterSeconds));

    return res.status(429).json({
      message: `${message} Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? "" : "s"}.`,
      code: "RATE_LIMITED",
      retryAfterSeconds,
    });
  };
}

module.exports = { createTokenBucketLimiter };
