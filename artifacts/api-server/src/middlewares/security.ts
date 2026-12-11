import type { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import type { CorsOptions } from "cors";

const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self' https://verses.quran.foundation https://audio.qurancdn.com https://mirrors.quranicaudio.com",
  "connect-src 'self' https://apis.quran.foundation https://apis-prelive.quran.foundation",
  "frame-ancestors 'self' https://replit.com https://*.replit.dev https://*.replit.app",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

export function securityHeaders(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader("Content-Security-Policy", CSP_DIRECTIVES);
  next();
}

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const rawDomains = [
    process.env["REPLIT_DOMAINS"] ?? "",
    process.env["REPLIT_DEV_DOMAIN"] ?? "",
  ]
    .join(",")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);

  for (const domain of rawDomains) {
    const clean = domain.replace(/^https?:\/\//, "").replace(/\/+$/, "");
    if (clean) {
      allowed.add(`https://${clean}`);
      allowed.add(`http://${clean}`);
    }
  }

  return allowed;
}

export function buildCorsOptions(): CorsOptions {
  const allowedOrigins = getAllowedOrigins();
  const isProd = process.env["NODE_ENV"] === "production";

  return {
    origin(origin, callback) {
      // Same-origin / server-to-server requests omit Origin
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      if (
        !isProd &&
        (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
          /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.replit\.dev$/i.test(origin))
      ) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    credentials: false,
    maxAge: 600,
  };
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createIpRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  methods?: string[];
}) {
  const buckets = new Map<string, RateBucket>();
  const { windowMs, maxRequests, methods } = options;

  // Periodic cleanup to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, windowMs);
  cleanupTimer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (methods && !methods.includes(req.method.toUpperCase())) {
      next();
      return;
    }

    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const existing = buckets.get(ip);

    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(maxRequests - 1));
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, maxRequests - existing.count);
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));

    if (existing.count > maxRequests) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: "Too many requests. Please slow down and try again shortly.",
      });
      return;
    }

    next();
  };
}

export const quranRateLimiter = createIpRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

export const squadWriteRateLimiter = createIpRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  methods: ["POST", "PUT", "PATCH", "DELETE"],
});

export const safeErrorHandler: ErrorRequestHandler = (
  err,
  req,
  res,
  _next,
): void => {
  const status =
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    typeof (err as { status: unknown }).status === "number"
      ? (err as { status: number }).status
      : 500;

  if (status === 413) {
    req.log?.warn("Rejected oversized request body");
    res.status(413).json({ error: "Request body is too large." });
    return;
  }

  if (status === 400) {
    req.log?.warn("Rejected malformed request body");
    res.status(400).json({ error: "Invalid request format." });
    return;
  }

  req.log?.error({ status }, "Unhandled server error");
  res.status(500).json({ error: "An unexpected error occurred." });
};
