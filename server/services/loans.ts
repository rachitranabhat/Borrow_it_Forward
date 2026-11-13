import type { CategoryId, ConditionId } from "../../shared/constants.ts";
import { MAX_ADVANCE_DAYS, MAX_OPEN_BORROWS } from "../../shared/constants.ts";
import type { CheckStage, ConditionCheck, Loan, LoanStatus, Summary } from "../../shared/types.ts";
import { AppError, badRequest, conflict, forbidden, notFound } from "../lib/errors.ts";
import { daysInclusive, isValidDate, localDate, now } from "../lib/util.ts";
import { audit, notify, type Ctx } from "./context.ts";
import { getProfile, listedCount, openBorrowCount } from "./people.ts";

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

interface LoanRow {
  id: number;
  status: LoanStatus;
  item_id: number;
  borrower_id: number;
  start_date: string;
  end_date: string;
  message: string;
  decline_reason: string;
  cancelled_by: "borrower" | "lender" | null;
  requested_at: string;
  decided_at: string | null;
  picked_up_at: string | null;
  returned_at: string | null;
  completed_at: string | null;
  item_title: string;
  item_category: CategoryId;
  item_photo_id: string | null;
  item_pickup_spot: string;
  item_status: string;
  owner_id: number;
  owner_first_name: string;
  owner_area: string;
}

const LOAN_SELECT = `
  SELECT l.id, l.status, l.item_id, l.borrower_id, l.start_date, l.end_date, l.message,
         l.decline_reason, l.cancelled_by, l.requested_at, l.decided_at, l.picked_up_at,
         l.returned_at, l.completed_at,
         i.title AS item_title, i.category AS item_category, i.photo_id AS item_photo_id,
         i.pickup_spot AS item_pickup_spot, i.status AS item_status,
         o.id AS owner_id, o.first_name AS owner_first_name, o.area AS owner_area
  FROM loans l
  JOIN items i ON i.id = l.item_id
  JOIN users o ON o.id = i.owner_id`;

function isOverdue(row: { status: LoanStatus; end_date: string }): boolean {
  return row.status === "on_loan" && row.end_date < localDate();
}

function checksFor(ctx: Ctx, loanId: number): ConditionCheck[] {
  return ctx.db
    .all<{
      stage: CheckStage;
      condition: ConditionId;
      note: string;
      photo_id: string | null;
      first_name: string;
      created_at: string;
    }>(
      `SELECT c.stage, c.condition, c.note, c.photo_id, u.first_name, c.created_at
       FROM condition_checks c JOIN users u ON u.id = c.by_user_id
       WHERE c.loan_id = ? ORDER BY c.id`,
      loanId,
    )
    .map((c) => ({
      stage: c.stage,
      condition: c.condition,
      note: c.note,
      photoId: c.photo_id,
      byFirstName: c.first_name,
      createdAt: c.created_at,
    }));
}

function toLoan(ctx: Ctx, row: LoanRow, viewerId: number): Loan {
  const role = row.owner_id === viewerId ? "lender" : "borrower";
  const overdue = isOverdue(row);
  const needsMyAction =
    role === "lender"
      ? row.status === "requested" || row.status === "return_pending"
      : row.status === "approved" || overdue;
  return {
    id: row.id,
    status: row.status,
    role,
    item: {
      id: row.item_id,
      title: row.item_title,
      category: row.item_category,
      photoId: row.item_photo_id,
      pickupSpot: row.item_pickup_spot,
    },
    owner: { id: row.owner_id, firstName: row.owner_first_name, area: row.owner_area },
    borrower: getProfile(ctx, row.borrower_id),
    startDate: row.start_date,
    endDate: row.end_date,
    message: row.message,
    declineReason: row.decline_reason,
    cancelledBy: row.cancelled_by,
    requestedAt: row.requested_at,
    decidedAt: row.decided_at,
    pickedUpAt: row.picked_up_at,
    returnedAt: row.returned_at,
    completedAt: row.completed_at,
    overdue,
    needsMyAction,
    checks: checksFor(ctx, row.id),
  };
}

/**
 * Loads a loan for someone who must be one of its two participants. Anyone
 * else gets "not found": the app does not confirm that other people's loans
 * exist.
 */
function loadForParticipant(ctx: Ctx, userId: number, loanId: number): LoanRow {
  const row = ctx.db.get<LoanRow>(`${LOAN_SELECT} WHERE l.id = ?`, loanId);
  if (!row || (row.owner_id !== userId && row.borrower_id !== userId)) throw notFound("request");
  return row;
}

export function getLoan(ctx: Ctx, userId: number, loanId: number): Loan {
  return toLoan(ctx, loadForParticipant(ctx, userId, loanId), userId);
}

export function listLoans(ctx: Ctx, userId: number, role: "borrower" | "lender"): Loan[] {
  const where = role === "borrower" ? "l.borrower_id = ?" : "i.owner_id = ?";
  const rows = ctx.db.all<LoanRow>(
    `${LOAN_SELECT} WHERE ${where} ORDER BY l.updated_at DESC, l.id DESC LIMIT 100`,
    userId,
  );
  return rows.map((row) => toLoan(ctx, row, userId));
}

export function getSummary(ctx: Ctx, userId: number): Summary {
  const today = localDate();
  const lending =
    ctx.db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM loans l JOIN items i ON i.id = l.item_id
       WHERE i.owner_id = ? AND l.status IN ('requested','return_pending')`,
      userId,
    )?.n ?? 0;
  const borrowing =
    ctx.db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM loans
       WHERE borrower_id = ? AND (status = 'approved' OR (status = 'on_loan' AND end_date < ?))`,
      userId,
      today,
    )?.n ?? 0;
  const notices = ctx.db.get<{ unread: number; latest: number | null }>(
    `SELECT COALESCE(SUM(read_at IS NULL), 0) AS unread, MAX(id) AS latest
     FROM notifications WHERE user_id = ?`,
    userId,
  );
  return {
    actionCount: lending + borrowing,
    borrowingActionCount: borrowing,
    lendingActionCount: lending,
    unreadCount: notices?.unread ?? 0,
    latestNoticeId: notices?.latest ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Rules shared by several transitions
// ---------------------------------------------------------------------------

/**
 * True when the item is already promised or out during the given dates.
 * An item that is out counts as taken until at least today, even if its
 * agreed return date has passed: it is not back until the owner has it.
 */
function datesTaken(
  ctx: Ctx,
  itemId: number,
  startDate: string,
  endDate: string,
  ignoreLoanId: number,
): boolean {
  const today = localDate();
  const rows = ctx.db.all<{ status: LoanStatus; start_date: string; end_date: string }>(
    `SELECT status, start_date, end_date FROM loans
     WHERE item_id = ? AND id <> ? AND status IN ('approved','on_loan','return_pending')`,
    itemId,
    ignoreLoanId,
  );
  return rows.some((other) => {
    const otherEnd =
      other.status !== "approved" && other.end_date < today ? today : other.end_date;
    return other.start_date <= endDate && startDate <= otherEnd;
  });
}

const STATUS_WORDS: Record<LoanStatus, string> = {
  requested: "waiting for a reply",
  approved: "approved",
  declined: "declined",
  cancelled: "cancelled",
  on_loan: "picked up",
  return_pending: "handed back",
  completed: "completed",
};

/** The request moved on since the screen was loaded (a stale or repeated tap). */
function stale(row: LoanRow): AppError {
  return conflict(
    "already_changed",
    `This request is already ${STATUS_WORDS[row.status]}. We've refreshed it for you.`,
    { status: row.status },
  );
}

/**
 * Moves a loan from one status to another. The WHERE clause re-checks the
 * current status inside the transaction, so of two competing actions exactly
 * one succeeds and the other is told the request has already changed.
 */
function transition(
  ctx: Ctx,
  row: LoanRow,
  from: LoanStatus[],
  to: LoanStatus,
  extra: Record<string, string | null> = {},
): void {
  const stamp = now();
  const columns = { status: to, updated_at: stamp, ...extra };
  const names = Object.keys(columns);
  const result = ctx.db.run(
    `UPDATE loans SET ${names.map((n) => `${n} = ?`).join(", ")}
     WHERE id = ? AND status IN (${from.map(() => "?").join(",")})`,
    ...Object.values(columns),
    row.id,
    ...from,
  );
  if (result.changes !== 1) throw stale(row);
}

export interface CheckInput {
  condition: ConditionId;
  note: string;
  photoId: string | null;
}

function recordCheck(ctx: Ctx, loanId: number, stage: CheckStage, userId: number, input: CheckInput) {
  if (input.photoId !== null) {
    const photo = ctx.db.get<{ uploader_id: number }>(
      "SELECT uploader_id FROM photos WHERE id = ?",
      input.photoId,
    );
    if (!photo || photo.uploader_id !== userId) {
      throw conflict("photo_missing", "That photo is no longer available. Please add it again.");
    }
  }
  ctx.db.run(
    `INSERT INTO condition_checks (loan_id, stage, by_user_id, condition, note, photo_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    loanId,
    stage,
    userId,
    input.condition,
    input.note,
    input.photoId,
    now(),
  );
}

const firstNameOf = (ctx: Ctx, userId: number): string =>
  ctx.db.get<{ first_name: string }>("SELECT first_name FROM users WHERE id = ?", userId)
    ?.first_name ?? "Someone";

// ---------------------------------------------------------------------------
// Transitions
// ---------------------------------------------------------------------------

export function requestLoan(
  ctx: Ctx,
  borrowerId: number,
  input: { itemId: number; startDate: string; endDate: string; message: string },
): number {
  return ctx.db.tx(() => {
    const item = ctx.db.get<{
      id: number;
      owner_id: number;
      title: string;
      status: string;
      max_days: number;
    }>("SELECT id, owner_id, title, status, max_days FROM items WHERE id = ?", input.itemId);
    if (!item || item.status === "removed") throw notFound("item");

    if (item.owner_id === borrowerId) {
      throw forbidden("own_item", "This is your own item, so there's nothing to request.");
    }
    if (item.status !== "listed") {
      throw conflict("not_listed", "The owner isn't lending this item at the moment.");
    }

    const open = ctx.db.get<{ id: number }>(
      `SELECT id FROM loans WHERE item_id = ? AND borrower_id = ?
         AND status IN ('requested','approved','on_loan','return_pending')`,
      item.id,
      borrowerId,
    );
    if (open) {
      throw conflict("already_requested", "You've already asked for this item.", {
        loanId: open.id,
      });
    }

    // The pay-it-forward rule: contribute to the pool before taking from it.
    if (listedCount(ctx, borrowerId) === 0) {
      throw forbidden(
        "need_listing",
        "List one item of your own first. Then you can borrow from anyone.",
      );
    }
    if (openBorrowCount(ctx, borrowerId) >= MAX_OPEN_BORROWS) {
      throw conflict(
        "too_many_open",
        `You can have ${MAX_OPEN_BORROWS} borrows open at a time. Finish or cancel one first.`,
      );
    }

    if (!isValidDate(input.startDate) || !isValidDate(input.endDate)) {
      throw badRequest("Choose a pick-up day and a return day.", { field: "startDate" });
    }
    // One day of slack for a phone whose clock or time zone differs slightly.
    if (input.startDate < localDate(-1)) {
      throw badRequest("The pick-up day can't be in the past.", { field: "startDate" });
    }
    if (input.startDate > localDate(MAX_ADVANCE_DAYS)) {
      throw badRequest(`Choose a pick-up day within the next ${MAX_ADVANCE_DAYS} days.`, {
        field: "startDate",
      });
    }
    if (input.endDate < input.startDate) {
      throw badRequest("The return day can't be before the pick-up day.", { field: "endDate" });
    }
    if (daysInclusive(input.startDate, input.endDate) > item.max_days) {
      const days = item.max_days === 1 ? "1 day" : `${item.max_days} days`;
      throw badRequest(`The owner lends this for up to ${days} at a time.`, { field: "endDate" });
    }
    if (datesTaken(ctx, item.id, input.startDate, input.endDate, 0)) {
      throw conflict(
        "dates_taken",
        "Someone else has this item on those days. Try different dates.",
        { field: "startDate" },
      );
    }

    const stamp = now();
    const { lastId } = ctx.db.run(
      `INSERT INTO loans (item_id, borrower_id, start_date, end_date, message, status,
                          requested_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'requested', ?, ?)`,
      item.id,
      borrowerId,
      input.startDate,
      input.endDate,
      input.message,
      stamp,
      stamp,
    );
    notify(
      ctx,
      item.owner_id,
      "request_received",
      `${firstNameOf(ctx, borrowerId)} would like to borrow your ${item.title}`,
      "Open the request to approve or decline.",
      lastId,
    );
    audit(ctx, borrowerId, "loan.requested", "loan", lastId, { itemId: item.id });
    return lastId;
  });
}

function assertLender(userId: number, row: LoanRow): void {
  if (row.owner_id !== userId) {
    throw forbidden("not_owner", "Only the item's owner can do that.");
  }
}

function assertBorrower(userId: number, row: LoanRow): void {
  if (row.borrower_id !== userId) {
    throw forbidden("not_borrower", "Only the person borrowing can do that.");
  }
}

export function approveLoan(ctx: Ctx, userId: number, loanId: number): void {
  ctx.db.tx(() => {
    const row = loadForParticipant(ctx, userId, loanId);
    assertLender(userId, row);
    if (row.status !== "requested") throw stale(row);
    if (row.item_status !== "listed") {
      throw conflict("not_listed", "This item is paused. Make it available again to approve requests.");
    }
    if (datesTaken(ctx, row.item_id, row.start_date, row.end_date, row.id)) {
      throw conflict(
        "dates_taken",
        "You've already promised this item to someone else on those days.",
      );
    }
    transition(ctx, row, ["requested"], "approved", { decided_at: now() });

    // Approving one request settles every other request for overlapping days.
    const others = ctx.db.all<{ id: number; borrower_id: number }>(
      `SELECT id, borrower_id FROM loans
       WHERE item_id = ? AND id <> ? AND status = 'requested'
         AND start_date <= ? AND ? <= end_date`,
      row.item_id,
      row.id,
      row.end_date,
      row.start_date,
    );
    const stamp = now();
    for (const other of others) {
      ctx.db.run(
        `UPDATE loans SET status = 'declined', decline_reason = ?, decided_at = ?, updated_at = ?
         WHERE id = ? AND status = 'requested'`,
        "It was lent to someone else for those days.",
        stamp,
        stamp,
        other.id,
      );
      notify(
        ctx,
        other.borrower_id,
        "request_declined",
        `${row.item_title} went to someone else`,
        "It was lent to another person for those days. You can ask for different dates.",
        other.id,
      );
    }

    notify(
      ctx,
      row.borrower_id,
      "request_approved",
      `${row.owner_first_name} approved your request`,
      `Pick up the ${row.item_title} at ${row.item_pickup_spot}.`,
      row.id,
    );
    audit(ctx, userId, "loan.approved", "loan", row.id, { autoDeclined: others.length });
  });
}

export function declineLoan(ctx: Ctx, userId: number, loanId: number, reason: string): void {
  ctx.db.tx(() => {
    const row = loadForParticipant(ctx, userId, loanId);
    assertLender(userId, row);
    if (row.status !== "requested") throw stale(row);
    transition(ctx, row, ["requested"], "declined", { decided_at: now(), decline_reason: reason });
    notify(
      ctx,
      row.borrower_id,
      "request_declined",
      `${row.owner_first_name} can't lend the ${row.item_title} this time`,
      reason || "You can look for a similar item or ask again for other dates.",
      row.id,
    );
    audit(ctx, userId, "loan.declined", "loan", row.id);
  });
}

export function cancelLoan(ctx: Ctx, userId: number, loanId: number): void {
  ctx.db.tx(() => {
    const row = loadForParticipant(ctx, userId, loanId);
    const isBorrower = row.borrower_id === userId;
    // A borrower may withdraw before pick-up; an owner may back out only of
    // something they approved. Declining is the owner's answer to a new request.
    const allowed: LoanStatus[] = isBorrower ? ["requested", "approved"] : ["approved"];
    if (!allowed.includes(row.status)) {
      if (row.status === "on_loan" || row.status === "return_pending") {
        throw conflict("already_out", "The item has already been picked up, so this can't be cancelled.");
      }
      throw stale(row);
    }
    transition(ctx, row, allowed, "cancelled", {
      cancelled_by: isBorrower ? "borrower" : "lender",
    });
    const otherId = isBorrower ? row.owner_id : row.borrower_id;
    const name = firstNameOf(ctx, userId);
    notify(
      ctx,
      otherId,
      "request_cancelled",
      isBorrower
        ? `${name} no longer needs your ${row.item_title}`
        : `${name} can't lend the ${row.item_title} after all`,
      isBorrower ? "The request was cancelled. Your item is free again." : "The borrow was cancelled.",
      row.id,
    );
    audit(ctx, userId, "loan.cancelled", "loan", row.id, { by: isBorrower ? "borrower" : "lender" });
  });
}

export function confirmPickup(ctx: Ctx, userId: number, loanId: number, check: CheckInput): void {
  ctx.db.tx(() => {
    const row = loadForParticipant(ctx, userId, loanId);
    assertBorrower(userId, row);
    if (row.status !== "approved") throw stale(row);
    const out = ctx.db.get<{ id: number }>(
      `SELECT id FROM loans WHERE item_id = ? AND id <> ? AND status IN ('on_loan','return_pending')`,
      row.item_id,
      row.id,
    );
    if (out) {
      throw conflict("already_out", "The previous borrower hasn't returned this item yet.");
    }
    transition(ctx, row, ["approved"], "on_loan", { picked_up_at: now() });
    recordCheck(ctx, row.id, "pickup", userId, check);
    notify(
      ctx,
      row.owner_id,
      "picked_up",
      `${firstNameOf(ctx, userId)} picked up your ${row.item_title}`,
      "Your item is helping someone. It's due back on the agreed day.",
      row.id,
    );
    audit(ctx, userId, "loan.picked_up", "loan", row.id, { condition: check.condition });
  });
}

export function startReturn(ctx: Ctx, userId: number, loanId: number, check: CheckInput): void {
  ctx.db.tx(() => {
    const row = loadForParticipant(ctx, userId, loanId);
    assertBorrower(userId, row);
    if (row.status !== "on_loan") throw stale(row);
    transition(ctx, row, ["on_loan"], "return_pending", { returned_at: now() });
    recordCheck(ctx, row.id, "return", userId, check);
    notify(
      ctx,
      row.owner_id,
      "return_started",
      `${firstNameOf(ctx, userId)} says your ${row.item_title} is back`,
      "Check it over and confirm you have it.",
      row.id,
    );
    audit(ctx, userId, "loan.return_started", "loan", row.id, { condition: check.condition });
  });
}

export function confirmReturn(ctx: Ctx, userId: number, loanId: number, check: CheckInput): void {
  ctx.db.tx(() => {
    const row = loadForParticipant(ctx, userId, loanId);
    assertLender(userId, row);
    // The owner can also close a loan the borrower forgot to mark as returned.
    if (row.status !== "return_pending" && row.status !== "on_loan") throw stale(row);
    const stamp = now();
    transition(ctx, row, ["return_pending", "on_loan"], "completed", {
      completed_at: stamp,
      returned_at: row.returned_at ?? stamp,
    });
    recordCheck(ctx, row.id, "received", userId, check);
    notify(
      ctx,
      row.borrower_id,
      "return_confirmed",
      `${row.owner_first_name} has the ${row.item_title} back`,
      "All done. Thanks for returning it.",
      row.id,
    );
    audit(ctx, userId, "loan.completed", "loan", row.id, { condition: check.condition });
  });
}
