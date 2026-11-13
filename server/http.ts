import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z, type ZodTypeAny } from "zod";
import { AppError, badRequest, unauthenticated } from "./lib/errors.ts";
import { userIdForSession } from "./services/auth.ts";
import { audit, type Ctx } from "./services/context.ts";

export const SESSION_COOKIE = "bif_session";

/** Wraps a handler so a thrown error or rejected promise reaches the error middleware. */
export function route(
  fn: (req: Request, res: Response) => unknown | Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => fn(req, res))
      .catch(next);
  };
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return null;
}

export function setSessionCookie(ctx: Ctx, res: Response, token: string, maxAgeMs: number): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true, // not readable by page scripts
    sameSite: "lax", // not sent on cross-site POSTs
    secure: ctx.config.cookieSecure,
    maxAge: maxAgeMs,
    path: "/",
  });
}

export function clearSessionCookie(ctx: Ctx, res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: ctx.config.cookieSecure,
    path: "/",
  });
}

/** The signed-in person's id. Set by `requireUser`. */
export function userId(res: Response): number {
  return res.locals.userId as number;
}

/** Every protected route sits behind this: no valid session, no access. */
export function requireUser(ctx: Ctx): RequestHandler {
  return (req, res, next) => {
    const token = readCookie(req, SESSION_COOKIE);
    const id = token ? userIdForSession(ctx, token) : null;
    if (id === null) return next(unauthenticated());
    res.locals.userId = id;
    next();
  };
}

/**
 * Cross-site request forgery guard for every state-changing request.
 * The client sends a custom header, which browsers do not allow a foreign
 * site to add without a CORS pre-flight (and this API allows no other origin).
 * If the browser states where the request came from, it must be this site.
 */
export function csrfGuard(): RequestHandler {
  return (req, _res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
    if (req.get("x-requested-with") !== "borrow-it-forward") {
      return next(new AppError(403, "bad_origin", "This request couldn't be verified. Please reload and try again."));
    }
    const origin = req.get("origin");
    if (origin) {
      let host = "";
      try {
        host = new URL(origin).host;
      } catch {
        host = "";
      }
      if (host !== req.get("host")) {
        return next(new AppError(403, "bad_origin", "This request couldn't be verified. Please reload and try again."));
      }
    }
    next();
  };
}

/** Parses input with a schema and turns the first problem into a friendly 400. */
export function parse<S extends ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue?.path[0];
  throw badRequest(issue?.message ?? "Please check what you entered.", {
    ...(typeof field === "string" ? { field } : {}),
  });
}

export function idParam(req: Request, name = "id"): number {
  const value = Number(req.params[name]);
  if (!Number.isInteger(value) || value <= 0) throw badRequest("That link isn't valid.");
  return value;
}

export function errorHandler(ctx: Ctx) {
  return (error: unknown, req: Request, res: Response, _next: NextFunction) => {
    void _next;
    if (error instanceof AppError) {
      if (error.status === 403 && typeof res.locals.userId === "number") {
        // Refused actions are kept for review; the transaction that refused
        // them has already rolled back, so this is recorded separately.
        audit(ctx, res.locals.userId, "denied", "request", null, {
          method: req.method,
          path: req.path,
          code: error.code,
        });
      }
      res.status(error.status).json({
        error: { code: error.code, message: error.message, details: error.details },
      });
      return;
    }
    const type = (error as { type?: string } | null)?.type;
    if (type === "entity.too.large") {
      res.status(413).json({
        error: { code: "too_large", message: "That's too large to send. Please try something smaller." },
      });
      return;
    }
    if (type === "entity.parse.failed") {
      res.status(400).json({
        error: { code: "invalid_input", message: "We couldn't read that request. Please try again." },
      });
      return;
    }
    // Unknown failure: full detail stays in the server log, never in the reply.
    console.error("[error]", req.method, req.path, error);
    res.status(500).json({
      error: { code: "server_error", message: "Something went wrong on our side. Please try again." },
    });
  };
}
