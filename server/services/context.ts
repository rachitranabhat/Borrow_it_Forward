import type { Config } from "../config.ts";
import type { Db } from "../db/connection.ts";
import { now } from "../lib/util.ts";

/** Everything a service needs. Passed explicitly so tests can build their own. */
export interface Ctx {
  db: Db;
  config: Config;
}

export function notify(
  ctx: Ctx,
  userId: number,
  kind: string,
  title: string,
  body: string,
  loanId: number | null,
): void {
  ctx.db.run(
    `INSERT INTO notifications (user_id, kind, title, body, loan_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    userId,
    kind,
    title,
    body,
    loanId,
    now(),
  );
}

export function audit(
  ctx: Ctx,
  actorId: number | null,
  action: string,
  entity: string,
  entityId: number | null,
  detail: Record<string, unknown> = {},
): void {
  ctx.db.run(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    actorId,
    action,
    entity,
    entityId,
    JSON.stringify(detail),
    now(),
  );
}

export function getSetting(ctx: Ctx, key: string, fallback: string): string {
  return ctx.db.get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key)?.value ?? fallback;
}

export function setSetting(ctx: Ctx, key: string, value: string): void {
  ctx.db.run(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}
