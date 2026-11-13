import type { NextFunction, Request, Response } from "express";
import { AppError } from "./errors.ts";

/**
 * Fixed-window, in-memory rate limiter keyed by client address. Enough for a
 * single-process prototype; a multi-instance deployment would need a shared
 * store (see docs/SECURITY.md).
 */
export function rateLimit(options: { windowMs: number; max: number; enabled: boolean }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  const sweep = setInterval(() => {
    const t = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= t) hits.delete(key);
  }, options.windowMs);
  sweep.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    if (!options.enabled) return next();
    const key = req.ip ?? "unknown";
    const t = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + options.windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > options.max) {
      const wait = Math.ceil((entry.resetAt - t) / 1000);
      res.setHeader("Retry-After", String(wait));
      return next(
        new AppError(
          429,
          "too_many_requests",
          `Too many attempts. Please wait ${wait} seconds and try again.`,
        ),
      );
    }
    next();
  };
}
