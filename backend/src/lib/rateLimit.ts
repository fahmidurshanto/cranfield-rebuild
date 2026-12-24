import type { NextFunction, Request, Response } from "express";

// Small in-memory fixed-window rate limiter for the abuse-prone Phase 3B
// endpoints (setPassword, resend activation, sendEmail). Per-process only:
// behind multiple backend instances each instance counts separately, so in
// production keep this as a first line and add the host/reverse-proxy limit
// (or a Redis-backed limiter) as the real ceiling. No new dependency.

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  /** Bucket key; defaults to client IP. */
  key?: (req: Request) => string;
  /** Injectable clock for tests. */
  now?: () => number;
}

export function rateLimit(options: RateLimitOptions) {
  const now = options.now || Date.now;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const at = now();
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= at) buckets.delete(k);
    }
    const key = options.key ? options.key(req) : req.ip || "unknown";
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= at) {
      bucket = { count: 0, resetAt: at + options.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > options.max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - at) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      return res
        .status(429)
        .json({ message: "Too many attempts. Please wait a while and try again." });
    }
    return next();
  };
}
