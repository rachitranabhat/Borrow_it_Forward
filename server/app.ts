import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import express, { type Express } from "express";
import helmet from "helmet";
import type { Config } from "./config.ts";
import { Db } from "./db/connection.ts";
import { migrate } from "./db/migrate.ts";
import { isSeeded, seed } from "./db/seed.ts";
import { csrfGuard, errorHandler } from "./http.ts";
import { apiRouter } from "./routes.ts";
import { purgeExpiredSessions } from "./services/auth.ts";
import type { Ctx } from "./services/context.ts";

export interface App {
  express: Express;
  ctx: Ctx;
  close: () => void;
}

/** Builds the whole application around one database. Used by the server and by tests. */
export async function createApp(config: Config): Promise<App> {
  mkdirSync(config.dataDir, { recursive: true });
  const db = new Db(path.join(config.dataDir, "borrow-it-forward.db"));
  migrate(db);
  const ctx: Ctx = { db, config };
  if (!isSeeded(ctx)) await seed(ctx);
  purgeExpiredSessions(ctx);

  const app = express();
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:"],
          mediaSrc: ["'self'", "blob:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      // The local demo runs over plain http on a LAN address, so the app must
      // not tell browsers to force https. Behind TLS, set COOKIE_SECURE=true.
      strictTransportSecurity: config.cookieSecure,
      referrerPolicy: { policy: "same-origin" },
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
    next();
  });

  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use("/api", express.json({ limit: "20kb" }), csrfGuard(), apiRouter(ctx));

  // In demo mode the same server also delivers the built web client.
  const indexFile = path.join(config.clientDir, "index.html");
  if (existsSync(indexFile)) {
    app.use(express.static(config.clientDir, { index: false, maxAge: "1h" }));
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexFile);
    });
  }

  app.use(errorHandler(ctx));

  return { express: app, ctx, close: () => db.close() };
}
