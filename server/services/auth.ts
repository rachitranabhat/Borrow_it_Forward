import { AppError, badRequest, conflict } from "../lib/errors.ts";
import { hashPassword, verifyPassword } from "../lib/password.ts";
import { now, randomToken, sha256 } from "../lib/util.ts";
import { audit, getSetting, setSetting, type Ctx } from "./context.ts";

const SESSION_DAYS = 7;

export function emailDomainAllowed(ctx: Ctx, email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return ctx.config.allowedEmailDomains.includes(domain);
}

/**
 * Decides the study condition for a new account (P1: half of participants see
 * the pay-it-forward chain, half do not). The facilitator picks the mode.
 */
function nextChainCondition(ctx: Ctx): boolean {
  const mode = getSetting(ctx, "new_account_chain", "on");
  if (mode === "off") return false;
  if (mode === "alternate") {
    const last = getSetting(ctx, "last_chain_condition", "off");
    const next = last === "on" ? "off" : "on";
    setSetting(ctx, "last_chain_condition", next);
    return next === "on";
  }
  return true;
}

export async function signUp(
  ctx: Ctx,
  input: { firstName: string; email: string; password: string; area: string },
): Promise<number> {
  const email = input.email.trim().toLowerCase();
  if (!emailDomainAllowed(ctx, email)) {
    throw badRequest(
      `Use your campus email (${ctx.config.allowedEmailDomains.map((d) => `@${d}`).join(" or ")}).`,
      { field: "email" },
    );
  }
  // Hash before opening the transaction: hashing is slow by design and the
  // database must not be held while it runs.
  const passwordHash = await hashPassword(input.password, ctx.config.scryptN);

  return ctx.db.tx(() => {
    const existing = ctx.db.get<{ id: number }>("SELECT id FROM users WHERE email = ?", email);
    if (existing) {
      throw conflict("email_taken", "An account with this email already exists. Try signing in.", {
        field: "email",
      });
    }
    const showChain = nextChainCondition(ctx);
    const { lastId } = ctx.db.run(
      `INSERT INTO users (email, password_hash, first_name, area, show_chain, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`,
      email,
      passwordHash,
      input.firstName,
      input.area,
      showChain ? 1 : 0,
      now(),
    );
    audit(ctx, lastId, "account.created", "user", lastId, { showChain });
    return lastId;
  });
}

// Compared against when the email is unknown, so a wrong email and a wrong
// password take the same time and give the same answer.
let decoyHash: Promise<string> | null = null;

export async function signIn(ctx: Ctx, input: { email: string; password: string }): Promise<number> {
  const email = input.email.trim().toLowerCase();
  const user = ctx.db.get<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = ? AND is_sample = 0",
    email,
  );
  decoyHash ??= hashPassword(randomToken(), ctx.config.scryptN);
  const ok = await verifyPassword(input.password, user?.password_hash ?? (await decoyHash));
  if (!user || !ok) {
    audit(ctx, user?.id ?? null, "signin.failed", "user", user?.id ?? null);
    throw new AppError(401, "wrong_credentials", "That email and password don't match. Please try again.");
  }
  audit(ctx, user.id, "signin.ok", "user", user.id);
  return user.id;
}

/** Creates a session and returns the secret to put in the cookie. */
export function createSession(ctx: Ctx, userId: number): { token: string; maxAgeMs: number } {
  const token = randomToken();
  const maxAgeMs = SESSION_DAYS * 86_400_000;
  ctx.db.run(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    sha256(token),
    userId,
    now(),
    new Date(Date.now() + maxAgeMs).toISOString(),
  );
  return { token, maxAgeMs };
}

export function userIdForSession(ctx: Ctx, token: string): number | null {
  const row = ctx.db.get<{ user_id: number; expires_at: string }>(
    "SELECT user_id, expires_at FROM sessions WHERE token_hash = ?",
    sha256(token),
  );
  if (!row) return null;
  if (row.expires_at <= now()) {
    ctx.db.run("DELETE FROM sessions WHERE token_hash = ?", sha256(token));
    return null;
  }
  return row.user_id;
}

export function destroySession(ctx: Ctx, token: string): void {
  ctx.db.run("DELETE FROM sessions WHERE token_hash = ?", sha256(token));
}

export function purgeExpiredSessions(ctx: Ctx): void {
  ctx.db.run("DELETE FROM sessions WHERE expires_at <= ?", now());
}
