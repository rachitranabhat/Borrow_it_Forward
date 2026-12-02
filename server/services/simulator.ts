import { localDate } from "../lib/util.ts";
import { AppError } from "../lib/errors.ts";
import { getSetting, type Ctx } from "./context.ts";
import {
  approveLoan,
  cancelLoan,
  confirmPickup,
  confirmReturn,
  declineLoan,
  requestLoan,
  startReturn,
} from "./loans.ts";

/**
 * The sample community.
 *
 * P1 commits to a prototype "pre-loaded with sample users and items, so
 * participants can complete every task without real items changing hands", and
 * P2 requires that participants finish core flows without a facilitator
 * stepping in. A participant working alone still needs someone on the other
 * side of each exchange, so the fictional sample members answer on their own:
 *
 *   1. A sample owner replies to a request for their item.
 *   2. A sample borrower picks up once a real owner approves.
 *   3. A sample borrower brings the item back a little later.
 *   4. A sample owner confirms they have their item back.
 *   5. A sample member asks to borrow a newcomer's first listing.
 *   6. After borrowing from a real person, that sample member's own item helps
 *      someone else, so the pay-it-forward chain has an onward link.
 *   7. A sample member whose request has gone unanswered for 30 minutes withdraws it.
 *
 * Every step calls the same service functions a real person's tap does, as
 * that sample member, so all the usual rules and permissions still apply.
 * Nothing is kept in memory: each tick looks at the database and acts on what
 * is due, so a restart loses nothing. Real members are never impersonated.
 */

const STALE_REQUEST_MINUTES = 30;

const GOOD = { condition: "good" as const, note: "", photoId: null };

const secondsAgo = (seconds: number): string => new Date(Date.now() - seconds * 1000).toISOString();

export function simulatorEnabled(ctx: Ctx): boolean {
  return getSetting(ctx, "simulator", ctx.config.simulatorEnabled ? "on" : "off") === "on";
}

/** One pass. Returns how many actions were taken (used by tests). */
export function simulatorTick(ctx: Ctx): number {
  if (!simulatorEnabled(ctx)) return 0;
  const reply = ctx.config.simulatorReplySeconds;
  let actions = 0;

  const attempt = (fn: () => void): void => {
    try {
      fn();
      actions += 1;
    } catch (error) {
      // A rule said no (for example the dates were taken meanwhile). That is a
      // normal outcome for a simulated person too; anything else is a bug.
      if (!(error instanceof AppError)) throw error;
    }
  };

  // 1. Sample owners answer requests from real people.
  const toAnswer = ctx.db.all<{ id: number; owner_id: number }>(
    `SELECT l.id, i.owner_id FROM loans l
       JOIN items i ON i.id = l.item_id
       JOIN users o ON o.id = i.owner_id
       JOIN users b ON b.id = l.borrower_id
     WHERE l.status = 'requested' AND o.is_sample = 1 AND b.is_sample = 0 AND l.requested_at <= ?
     ORDER BY l.id`,
    secondsAgo(reply),
  );
  for (const loan of toAnswer) {
    try {
      approveLoan(ctx, loan.owner_id, loan.id);
      actions += 1;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      attempt(() => declineLoan(ctx, loan.owner_id, loan.id, "It isn't free on those days."));
    }
  }

  // 2. Sample borrowers pick up what a real owner approved.
  const toPickUp = ctx.db.all<{ id: number; borrower_id: number }>(
    `SELECT l.id, l.borrower_id FROM loans l
       JOIN items i ON i.id = l.item_id
       JOIN users o ON o.id = i.owner_id
       JOIN users b ON b.id = l.borrower_id
     WHERE l.status = 'approved' AND b.is_sample = 1 AND o.is_sample = 0 AND l.decided_at <= ?`,
    secondsAgo(reply),
  );
  for (const loan of toPickUp) attempt(() => confirmPickup(ctx, loan.borrower_id, loan.id, GOOD));

  // 3. ...and bring it back. Days are compressed into seconds for the prototype.
  const toReturn = ctx.db.all<{ id: number; borrower_id: number }>(
    `SELECT l.id, l.borrower_id FROM loans l
       JOIN items i ON i.id = l.item_id
       JOIN users o ON o.id = i.owner_id
       JOIN users b ON b.id = l.borrower_id
     WHERE l.status = 'on_loan' AND b.is_sample = 1 AND o.is_sample = 0 AND l.picked_up_at <= ?`,
    secondsAgo(reply * 2),
  );
  for (const loan of toReturn) attempt(() => startReturn(ctx, loan.borrower_id, loan.id, GOOD));

  // 4. Sample owners confirm a real borrower's return.
  const toConfirm = ctx.db.all<{ id: number; owner_id: number }>(
    `SELECT l.id, i.owner_id FROM loans l
       JOIN items i ON i.id = l.item_id
       JOIN users o ON o.id = i.owner_id
       JOIN users b ON b.id = l.borrower_id
     WHERE l.status = 'return_pending' AND o.is_sample = 1 AND b.is_sample = 0 AND l.returned_at <= ?`,
    secondsAgo(reply),
  );
  for (const loan of toConfirm) attempt(() => confirmReturn(ctx, loan.owner_id, loan.id, GOOD));

  // 5. A newcomer's first listing gets a request (and a fresh one if declined or withdrawn).
  const firstListings = ctx.db.all<{ id: number; owner_id: number; max_days: number }>(
    // With a single MIN(), SQLite takes the other columns from that same row.
    `SELECT MIN(i.id) AS id, i.owner_id, i.max_days FROM items i
       JOIN users o ON o.id = i.owner_id
     WHERE o.is_sample = 0 AND i.status = 'listed' AND i.created_at <= ?
       AND NOT EXISTS (
         SELECT 1 FROM loans l JOIN items i2 ON i2.id = l.item_id
         WHERE i2.owner_id = i.owner_id
           AND (
             l.status IN ('requested', 'approved', 'on_loan', 'return_pending', 'completed')
             OR l.updated_at > ?
           )
       )
     GROUP BY i.owner_id ORDER BY id DESC`,
    secondsAgo(reply * 2),
    secondsAgo(reply * 2),
  );
  for (const item of firstListings) {
    const prior = ctx.db
      .all<{ borrower_id: number }>(
        "SELECT DISTINCT borrower_id FROM loans WHERE item_id = ?",
        item.id,
      )
      .map((r) => r.borrower_id);
    const requester =
      pickSampleMember(ctx, item.id + prior.length, [item.owner_id, ...prior]) ??
      pickSampleMember(ctx, item.id, [item.owner_id]);
    if (requester === null) continue;
    attempt(() =>
      requestLoan(ctx, requester, {
        itemId: item.id,
        startDate: localDate(),
        endDate: localDate(Math.min(item.max_days, 2) - 1),
        message: "Hi! I only need it briefly and will take good care of it.",
      }),
    );
  }

  // 6. The favour moves on: the sample borrower's own item helps someone else.
  const moveOn = ctx.db.all<{ borrower_id: number; picked_up_at: string }>(
    `SELECT l.borrower_id, l.picked_up_at FROM loans l
       JOIN items i ON i.id = l.item_id
       JOIN users o ON o.id = i.owner_id
       JOIN users b ON b.id = l.borrower_id
     WHERE l.status = 'completed' AND b.is_sample = 1 AND o.is_sample = 0
       AND NOT EXISTS (
         SELECT 1 FROM loans n JOIN items ni ON ni.id = n.item_id
         WHERE ni.owner_id = l.borrower_id AND n.picked_up_at > l.picked_up_at)`,
  );
  for (const link of moveOn) {
    const free = ctx.db.get<{ id: number }>(
      `SELECT i.id FROM items i
       WHERE i.owner_id = ? AND i.status = 'listed'
         AND NOT EXISTS (SELECT 1 FROM loans l WHERE l.item_id = i.id
                         AND l.status IN ('requested','approved','on_loan','return_pending'))
       ORDER BY i.id LIMIT 1`,
      link.borrower_id,
    );
    if (!free) continue;
    const next = pickSampleMember(ctx, free.id, [link.borrower_id]);
    if (next === null) continue;
    attempt(() => {
      ctx.db.tx(() => {
        const today = localDate();
        const loanId = requestLoan(ctx, next, {
          itemId: free.id,
          startDate: today,
          endDate: today,
          message: "",
        });
        approveLoan(ctx, link.borrower_id, loanId);
        confirmPickup(ctx, next, loanId, GOOD);
        startReturn(ctx, next, loanId, GOOD);
        confirmReturn(ctx, link.borrower_id, loanId, GOOD);
      });
    });
  }

  // 7. A sample member who has waited a long time for an answer gives up, so
  //    abandoned test accounts cannot tie up the whole sample community.
  const gaveUp = ctx.db.all<{ id: number; borrower_id: number }>(
    `SELECT l.id, l.borrower_id FROM loans l
       JOIN users b ON b.id = l.borrower_id
     WHERE l.status = 'requested' AND b.is_sample = 1 AND l.requested_at <= ?`,
    secondsAgo(STALE_REQUEST_MINUTES * 60),
  );
  for (const loan of gaveUp) attempt(() => cancelLoan(ctx, loan.borrower_id, loan.id));

  return actions;
}

/** Picks a sample member who may borrow, varying with `seed` so it isn't always the same face. */
function pickSampleMember(ctx: Ctx, seed: number, exclude: number[]): number | null {
  const candidates = ctx.db
    .all<{ id: number }>(
      `SELECT u.id FROM users u
       WHERE u.is_sample = 1
         AND EXISTS (SELECT 1 FROM items i WHERE i.owner_id = u.id AND i.status = 'listed')
         AND (SELECT COUNT(*) FROM loans l WHERE l.borrower_id = u.id
              AND l.status IN ('requested','approved','on_loan','return_pending')) < 2
       ORDER BY u.id`,
    )
    .map((r) => r.id)
    .filter((id) => !exclude.includes(id));
  if (candidates.length === 0) return null;
  return candidates[seed % candidates.length] ?? null;
}

export function startSimulator(ctx: Ctx, intervalMs = 2000): () => void {
  const timer = setInterval(() => {
    try {
      simulatorTick(ctx);
    } catch (error) {
      console.error("[simulator]", error);
    }
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
