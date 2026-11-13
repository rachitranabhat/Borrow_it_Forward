import { timingSafeEqual } from "node:crypto";
import express, { Router } from "express";
import type { FacilitatorState, Meta, Notice } from "../shared/types.ts";
import { seed, wipe } from "./db/seed.ts";
import {
  clearSessionCookie,
  idParam,
  parse,
  readCookie,
  requireUser,
  route,
  SESSION_COOKIE,
  setSessionCookie,
  userId,
} from "./http.ts";
import { AppError, badRequest } from "./lib/errors.ts";
import { rateLimit } from "./lib/rateLimit.ts";
import { now } from "./lib/util.ts";
import {
  browseSchema,
  chainToggleSchema,
  checkSchema,
  declineSchema,
  facilitatorSettingsSchema,
  itemSchema,
  itemStatusSchema,
  loanRequestSchema,
  profileSchema,
  signInSchema,
  signUpSchema,
} from "./schemas.ts";
import { createSession, destroySession, signIn, signUp } from "./services/auth.ts";
import { getChain } from "./services/chain.ts";
import { audit, getSetting, setSetting, type Ctx } from "./services/context.ts";
import {
  browseItems,
  createItem,
  findItemByCode,
  getItem,
  myItems,
  setItemStatus,
  updateItem,
} from "./services/items.ts";
import {
  approveLoan,
  cancelLoan,
  confirmPickup,
  confirmReturn,
  declineLoan,
  getLoan,
  getSummary,
  listLoans,
  requestLoan,
  startReturn,
} from "./services/loans.ts";
import { getMe, updateMe } from "./services/people.ts";
import { MAX_PHOTO_BYTES, photoPath, savePhoto } from "./services/photos.ts";
import { simulatorEnabled } from "./services/simulator.ts";

export function apiRouter(ctx: Ctx): Router {
  const api = Router();
  const signedIn = requireUser(ctx);
  const limiter = (max: number) =>
    rateLimit({ windowMs: 60_000, max, enabled: ctx.config.rateLimit });

  api.use(limiter(600)); // generous ceiling for the whole API, per client
  const authLimit = limiter(10); // sign-in, sign-up and PIN attempts
  const uploadLimit = limiter(20);

  // ----- Public ------------------------------------------------------------

  api.get(
    "/meta",
    route((_req, res) => {
      const meta: Meta = {
        emailDomains: ctx.config.allowedEmailDomains,
        demo: true,
        simulator: simulatorEnabled(ctx),
      };
      res.json(meta);
    }),
  );

  api.post(
    "/auth/signup",
    authLimit,
    route(async (req, res) => {
      const input = parse(signUpSchema, req.body);
      const id = await signUp(ctx, input);
      const session = createSession(ctx, id);
      setSessionCookie(ctx, res, session.token, session.maxAgeMs);
      res.status(201).json(getMe(ctx, id));
    }),
  );

  api.post(
    "/auth/signin",
    authLimit,
    route(async (req, res) => {
      const input = parse(signInSchema, req.body);
      const id = await signIn(ctx, input);
      // A fresh session id on every sign-in: an old or planted one is never reused.
      const old = readCookie(req, SESSION_COOKIE);
      if (old) destroySession(ctx, old);
      const session = createSession(ctx, id);
      setSessionCookie(ctx, res, session.token, session.maxAgeMs);
      res.json(getMe(ctx, id));
    }),
  );

  api.post(
    "/auth/signout",
    route((req, res) => {
      const token = readCookie(req, SESSION_COOKIE);
      if (token) destroySession(ctx, token);
      clearSessionCookie(ctx, res);
      res.status(204).end();
    }),
  );

  // ----- Me ----------------------------------------------------------------

  api.get("/me", signedIn, route((_req, res) => res.json(getMe(ctx, userId(res)))));

  api.patch(
    "/me",
    signedIn,
    route((req, res) => res.json(updateMe(ctx, userId(res), parse(profileSchema, req.body)))),
  );

  api.get("/me/summary", signedIn, route((_req, res) => res.json(getSummary(ctx, userId(res)))));

  api.get(
    "/notifications",
    signedIn,
    route((_req, res) => {
      const rows = ctx.db.all<{
        id: number;
        kind: string;
        title: string;
        body: string;
        loan_id: number | null;
        created_at: string;
        read_at: string | null;
      }>(
        `SELECT id, kind, title, body, loan_id, created_at, read_at FROM notifications
         WHERE user_id = ? ORDER BY id DESC LIMIT 40`,
        userId(res),
      );
      const notices: Notice[] = rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        body: r.body,
        loanId: r.loan_id,
        createdAt: r.created_at,
        read: r.read_at !== null,
      }));
      res.json(notices);
    }),
  );

  api.post(
    "/notifications/read",
    signedIn,
    route((_req, res) => {
      ctx.db.run(
        "UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL",
        now(),
        userId(res),
      );
      res.status(204).end();
    }),
  );

  api.get("/chain", signedIn, route((_req, res) => res.json(getChain(ctx, userId(res)))));

  // ----- Items -------------------------------------------------------------

  api.get(
    "/items",
    signedIn,
    route((req, res) => {
      const query = parse(browseSchema, req.query);
      res.json(
        browseItems(ctx, userId(res), {
          q: query.q,
          category: query.category,
          availableOnly: query.available === "1",
        }),
      );
    }),
  );

  api.get("/items/mine", signedIn, route((_req, res) => res.json(myItems(ctx, userId(res)))));

  api.get(
    "/items/by-code/:code",
    signedIn,
    limiter(30), // slows down guessing of tag codes
    route((req, res) => res.json({ id: findItemByCode(ctx, String(req.params.code)) })),
  );

  api.get(
    "/items/:id",
    signedIn,
    route((req, res) => res.json(getItem(ctx, userId(res), idParam(req)))),
  );

  api.post(
    "/items",
    signedIn,
    route((req, res) => {
      const id = createItem(ctx, userId(res), parse(itemSchema, req.body));
      res.status(201).json(getItem(ctx, userId(res), id));
    }),
  );

  api.put(
    "/items/:id",
    signedIn,
    route((req, res) => {
      const id = idParam(req);
      updateItem(ctx, userId(res), id, parse(itemSchema, req.body));
      res.json(getItem(ctx, userId(res), id));
    }),
  );

  api.post(
    "/items/:id/status",
    signedIn,
    route((req, res) => {
      const id = idParam(req);
      const { status } = parse(itemStatusSchema, req.body);
      setItemStatus(ctx, userId(res), id, status);
      res.json({ status });
    }),
  );

  // ----- Loans -------------------------------------------------------------

  api.get(
    "/loans",
    signedIn,
    route((req, res) => {
      const role = req.query.role === "lender" ? "lender" : "borrower";
      res.json(listLoans(ctx, userId(res), role));
    }),
  );

  api.get(
    "/loans/:id",
    signedIn,
    route((req, res) => res.json(getLoan(ctx, userId(res), idParam(req)))),
  );

  api.post(
    "/loans",
    signedIn,
    route((req, res) => {
      const id = requestLoan(ctx, userId(res), parse(loanRequestSchema, req.body));
      res.status(201).json(getLoan(ctx, userId(res), id));
    }),
  );

  /** Registers a loan action and replies with the loan as it now stands. */
  const loanAction = (path: string, act: (uid: number, loanId: number, body: unknown) => void) =>
    api.post(
      `/loans/:id/${path}`,
      signedIn,
      route((req, res) => {
        const id = idParam(req);
        act(userId(res), id, req.body);
        res.json(getLoan(ctx, userId(res), id));
      }),
    );

  loanAction("approve", (uid, id) => approveLoan(ctx, uid, id));
  loanAction("decline", (uid, id, body) => declineLoan(ctx, uid, id, parse(declineSchema, body ?? {}).reason));
  loanAction("cancel", (uid, id) => cancelLoan(ctx, uid, id));
  loanAction("pickup", (uid, id, body) => confirmPickup(ctx, uid, id, parse(checkSchema, body)));
  loanAction("return", (uid, id, body) => startReturn(ctx, uid, id, parse(checkSchema, body)));
  loanAction("confirm-return", (uid, id, body) => confirmReturn(ctx, uid, id, parse(checkSchema, body)));

  // ----- Photos ------------------------------------------------------------

  api.post(
    "/photos",
    signedIn,
    uploadLimit,
    express.raw({ type: "image/jpeg", limit: MAX_PHOTO_BYTES }),
    route((req, res) => {
      if (!Buffer.isBuffer(req.body)) throw badRequest("Please choose a photo.");
      res.status(201).json({ id: savePhoto(ctx, userId(res), req.body) });
    }),
  );

  api.get(
    "/photos/:id",
    signedIn,
    route((req, res) => {
      const file = photoPath(ctx, userId(res), String(req.params.id));
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.sendFile(file);
    }),
  );

  // ----- Facilitator (study set-up) ---------------------------------------
  // Protected by a PIN rather than a member account: it is used by the test
  // team between sessions, not by participants.

  const facilitator = Router();
  facilitator.use(limiter(30), (req, _res, next) => {
    const given = Buffer.from(String(req.get("x-facilitator-pin") ?? ""));
    const expected = Buffer.from(ctx.config.facilitatorPin);
    const ok = given.length === expected.length && timingSafeEqual(given, expected);
    next(ok ? undefined : new AppError(401, "wrong_pin", "That PIN isn't right."));
  });

  const facilitatorState = (): FacilitatorState => {
    const count = (sql: string) => ctx.db.get<{ n: number }>(sql)?.n ?? 0;
    return {
      simulator: simulatorEnabled(ctx),
      newAccountChain: getSetting(ctx, "new_account_chain", "on") as FacilitatorState["newAccountChain"],
      counts: {
        accounts: count("SELECT COUNT(*) AS n FROM users WHERE is_sample = 0"),
        sampleMembers: count("SELECT COUNT(*) AS n FROM users WHERE is_sample = 1"),
        items: count("SELECT COUNT(*) AS n FROM items WHERE status <> 'removed'"),
        loans: count("SELECT COUNT(*) AS n FROM loans"),
      },
      accounts: ctx.db
        .all<{ id: number; first_name: string; show_chain: number; created_at: string }>(
          "SELECT id, first_name, show_chain, created_at FROM users WHERE is_sample = 0 ORDER BY id DESC LIMIT 50",
        )
        .map((u) => ({
          id: u.id,
          firstName: u.first_name,
          showChain: u.show_chain === 1,
          createdAt: u.created_at,
        })),
    };
  };

  facilitator.get("/state", route((_req, res) => res.json(facilitatorState())));

  facilitator.post(
    "/settings",
    route((req, res) => {
      const input = parse(facilitatorSettingsSchema, req.body);
      if (input.simulator !== undefined) setSetting(ctx, "simulator", input.simulator ? "on" : "off");
      if (input.newAccountChain !== undefined) setSetting(ctx, "new_account_chain", input.newAccountChain);
      audit(ctx, null, "facilitator.settings", "settings", null, input);
      res.json(facilitatorState());
    }),
  );

  facilitator.post(
    "/accounts/:id/chain",
    route((req, res) => {
      const { showChain } = parse(chainToggleSchema, req.body);
      ctx.db.run(
        "UPDATE users SET show_chain = ? WHERE id = ? AND is_sample = 0",
        showChain ? 1 : 0,
        idParam(req),
      );
      res.json(facilitatorState());
    }),
  );

  facilitator.post(
    "/reset",
    route(async (_req, res) => {
      wipe(ctx);
      await seed(ctx);
      audit(ctx, null, "facilitator.reset", "database", null);
      res.json(facilitatorState());
    }),
  );

  api.use("/facilitator", facilitator);

  api.use((_req, _res, next) => next(new AppError(404, "not_found", "We couldn't find that.")));

  return api;
}
