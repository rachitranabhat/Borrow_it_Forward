import type { CategoryId } from "../../shared/constants.ts";
import { MAX_OPEN_BORROWS } from "../../shared/constants.ts";
import type {
  Availability,
  DateRange,
  ItemDetail,
  ItemStatus,
  ItemSummary,
  MyItem,
  RequestBlock,
} from "../../shared/types.ts";
import { conflict, forbidden, notFound } from "../lib/errors.ts";
import { escapeLike, localDate, normaliseItemCode, now, randomItemCode } from "../lib/util.ts";
import { audit, notify, type Ctx } from "./context.ts";
import { getProfile, listedCount, openBorrowCount } from "./people.ts";

interface ItemRow {
  id: number;
  public_code: string;
  owner_id: number;
  title: string;
  description: string;
  category: CategoryId;
  pickup_spot: string;
  max_days: number;
  photo_id: string | null;
  status: ItemStatus;
  owner_first_name: string;
  owner_area: string;
}

const ITEM_SELECT = `
  SELECT i.id, i.public_code, i.owner_id, i.title, i.description, i.category, i.pickup_spot,
         i.max_days, i.photo_id, i.status,
         u.first_name AS owner_first_name, u.area AS owner_area
  FROM items i JOIN users u ON u.id = i.owner_id`;

interface BookingRow {
  item_id: number;
  status: "approved" | "on_loan" | "return_pending";
  start_date: string;
  end_date: string;
}

/** Approved and active loans for a set of items, i.e. the dates already taken. */
function bookingsFor(ctx: Ctx, itemIds: number[]): Map<number, BookingRow[]> {
  const map = new Map<number, BookingRow[]>();
  if (itemIds.length === 0) return map;
  const marks = itemIds.map(() => "?").join(",");
  const rows = ctx.db.all<BookingRow>(
    `SELECT item_id, status, start_date, end_date FROM loans
     WHERE status IN ('approved','on_loan','return_pending') AND item_id IN (${marks})
     ORDER BY start_date`,
    ...itemIds,
  );
  for (const row of rows) {
    const list = map.get(row.item_id) ?? [];
    list.push(row);
    map.set(row.item_id, list);
  }
  return map;
}

/**
 * Availability is derived from the item's own status and its loans, never
 * stored: there is no second copy of the truth that could fall out of step.
 */
function availability(status: ItemStatus, bookings: BookingRow[]): Availability {
  if (status === "removed") return { state: "removed", until: null, overdue: false };
  const today = localDate();
  const out = bookings.find((b) => b.status === "on_loan" || b.status === "return_pending");
  if (out) return { state: "on_loan", until: out.end_date, overdue: out.end_date < today };
  if (status === "paused") return { state: "paused", until: null, overdue: false };
  const held = bookings.find((b) => b.status === "approved" && b.start_date <= today);
  if (held) return { state: "reserved", until: held.end_date, overdue: false };
  return { state: "available", until: null, overdue: false };
}

function toSummary(row: ItemRow, bookings: BookingRow[], viewerId: number): ItemSummary {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    pickupSpot: row.pickup_spot,
    maxDays: row.max_days,
    photoId: row.photo_id,
    status: row.status,
    availability: availability(row.status, bookings),
    owner: { id: row.owner_id, firstName: row.owner_first_name, area: row.owner_area },
    isMine: row.owner_id === viewerId,
  };
}

export function browseItems(
  ctx: Ctx,
  viewerId: number,
  filter: { q?: string; category?: CategoryId; availableOnly?: boolean },
): ItemSummary[] {
  const where = ["i.status = 'listed'"];
  const params: (string | number)[] = [];
  if (filter.category) {
    where.push("i.category = ?");
    params.push(filter.category);
  }
  const q = filter.q?.trim();
  if (q) {
    // Testing: participants' wording often differed from item titles, so every
    // word must match somewhere (title, description or category), in any order,
    // and a plural "s" is ignored ("luggage scales" finds "Luggage scale").
    for (const word of q.toLowerCase().split(/\s+/).slice(0, 6)) {
      const stem = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
      where.push("(i.title LIKE ? ESCAPE '\\' OR i.description LIKE ? ESCAPE '\\' OR i.category LIKE ? ESCAPE '\\')");
      const pattern = `%${escapeLike(stem)}%`;
      params.push(pattern, pattern, pattern);
    }
  }
  const rows = ctx.db.all<ItemRow>(
    `${ITEM_SELECT} WHERE ${where.join(" AND ")} ORDER BY i.created_at DESC, i.id DESC LIMIT 200`,
    ...params,
  );
  const bookings = bookingsFor(ctx, rows.map((r) => r.id));
  const items = rows.map((row) => toSummary(row, bookings.get(row.id) ?? [], viewerId));
  return filter.availableOnly ? items.filter((i) => i.availability.state === "available") : items;
}

function timesLent(ctx: Ctx, itemId: number): number {
  return (
    ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loans WHERE item_id = ? AND picked_up_at IS NOT NULL",
      itemId,
    )?.n ?? 0
  );
}

function pendingCount(ctx: Ctx, itemId: number): number {
  return (
    ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loans WHERE item_id = ? AND status = 'requested'",
      itemId,
    )?.n ?? 0
  );
}

export function myItems(ctx: Ctx, ownerId: number): MyItem[] {
  const rows = ctx.db.all<ItemRow>(
    `${ITEM_SELECT} WHERE i.owner_id = ? AND i.status <> 'removed' ORDER BY i.created_at DESC, i.id DESC`,
    ownerId,
  );
  const bookings = bookingsFor(ctx, rows.map((r) => r.id));
  return rows.map((row) => ({
    ...toSummary(row, bookings.get(row.id) ?? [], ownerId),
    pendingRequestCount: pendingCount(ctx, row.id),
    timesLent: timesLent(ctx, row.id),
  }));
}

function loadItem(ctx: Ctx, itemId: number): ItemRow {
  const row = ctx.db.get<ItemRow>(`${ITEM_SELECT} WHERE i.id = ?`, itemId);
  if (!row) throw notFound("item");
  return row;
}

/** Why this viewer cannot request this item right now, or null if they can. */
export function requestBlock(
  ctx: Ctx,
  viewerId: number,
  item: { id: number; owner_id: number; status: ItemStatus },
  myOpenLoanId: number | null,
): RequestBlock | null {
  if (item.owner_id === viewerId) return "own_item";
  if (item.status !== "listed") return "not_listed";
  if (myOpenLoanId !== null) return "already_requested";
  if (listedCount(ctx, viewerId) === 0) return "need_listing";
  if (openBorrowCount(ctx, viewerId) >= MAX_OPEN_BORROWS) return "too_many_open";
  return null;
}

export function getItem(ctx: Ctx, viewerId: number, itemId: number): ItemDetail {
  const row = loadItem(ctx, itemId);
  const isMine = row.owner_id === viewerId;
  // A removed item stays reachable only for its owner; for everyone else it is gone.
  if (row.status === "removed" && !isMine) throw notFound("item");

  const bookings = bookingsFor(ctx, [row.id]).get(row.id) ?? [];
  const myOpen = ctx.db.get<{ id: number }>(
    `SELECT id FROM loans WHERE item_id = ? AND borrower_id = ?
       AND status IN ('requested','approved','on_loan','return_pending')`,
    row.id,
    viewerId,
  );
  const myOpenLoanId = myOpen?.id ?? null;
  const blockedBy = requestBlock(ctx, viewerId, row, myOpenLoanId);
  const bookedRanges: DateRange[] = bookings.map((b) => ({
    startDate: b.start_date,
    endDate: b.end_date,
  }));

  return {
    ...toSummary(row, bookings, viewerId),
    description: row.description,
    ownerProfile: getProfile(ctx, row.owner_id),
    bookedRanges,
    myOpenLoanId,
    request: { allowed: blockedBy === null, blockedBy },
    code: isMine ? row.public_code : null,
    pendingRequestCount: isMine ? pendingCount(ctx, row.id) : null,
    timesLent: timesLent(ctx, row.id),
  };
}

/** Resolves a scanned or typed tag code to an item id. Identification only. */
export function findItemByCode(ctx: Ctx, input: string): number {
  const code = normaliseItemCode(input);
  const row = code
    ? ctx.db.get<{ id: number }>(
        "SELECT id FROM items WHERE public_code = ? AND status <> 'removed'",
        code,
      )
    : undefined;
  if (!row) {
    throw conflict("unknown_code", "That code doesn't match any item. Check it and try again.");
  }
  return row.id;
}

export interface ItemInput {
  title: string;
  description: string;
  category: CategoryId;
  pickupSpot: string;
  maxDays: number;
  photoId: string | null;
}

function assertOwnPhoto(ctx: Ctx, userId: number, photoId: string | null): void {
  if (photoId === null) return;
  const photo = ctx.db.get<{ uploader_id: number }>(
    "SELECT uploader_id FROM photos WHERE id = ?",
    photoId,
  );
  if (!photo || photo.uploader_id !== userId) {
    throw conflict("photo_missing", "That photo is no longer available. Please add it again.");
  }
}

export function createItem(ctx: Ctx, ownerId: number, input: ItemInput): number {
  return ctx.db.tx(() => {
    assertOwnPhoto(ctx, ownerId, input.photoId);
    const stamp = now();
    const { lastId } = ctx.db.run(
      `INSERT INTO items (public_code, owner_id, title, description, category, pickup_spot,
                          max_days, photo_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'listed', ?, ?)`,
      randomItemCode(),
      ownerId,
      input.title,
      input.description,
      input.category,
      input.pickupSpot,
      input.maxDays,
      input.photoId,
      stamp,
      stamp,
    );
    audit(ctx, ownerId, "item.created", "item", lastId);
    return lastId;
  });
}

/** Loads an item for a change and refuses anyone but its owner. */
function ownedItem(ctx: Ctx, userId: number, itemId: number): ItemRow {
  const row = loadItem(ctx, itemId);
  if (row.status === "removed") throw notFound("item");
  if (row.owner_id !== userId) {
    throw forbidden("not_owner", "Only the owner can change this item.");
  }
  return row;
}

export function updateItem(ctx: Ctx, userId: number, itemId: number, input: ItemInput): void {
  ctx.db.tx(() => {
    ownedItem(ctx, userId, itemId);
    assertOwnPhoto(ctx, userId, input.photoId);
    ctx.db.run(
      `UPDATE items SET title = ?, description = ?, category = ?, pickup_spot = ?, max_days = ?,
                        photo_id = ?, updated_at = ? WHERE id = ?`,
      input.title,
      input.description,
      input.category,
      input.pickupSpot,
      input.maxDays,
      input.photoId,
      now(),
      itemId,
    );
    audit(ctx, userId, "item.updated", "item", itemId);
  });
}

export function setItemStatus(ctx: Ctx, userId: number, itemId: number, status: ItemStatus): void {
  ctx.db.tx(() => {
    const item = ownedItem(ctx, userId, itemId);
    if (item.status === status) return; // Already there: repeating the tap changes nothing.

    if (status !== "listed") {
      // Pay-it-forward rule, kept honest: someone who is borrowing right now
      // cannot take their only contribution out of the pool.
      const stillListed = listedCount(ctx, userId) - (item.status === "listed" ? 1 : 0);
      if (stillListed === 0 && openBorrowCount(ctx, userId) > 0) {
        throw conflict(
          "last_listing",
          "You're borrowing right now, so please keep at least one item listed until you've returned it.",
        );
      }
    }

    if (status === "removed") {
      const committed = ctx.db.get<{ n: number }>(
        `SELECT COUNT(*) AS n FROM loans
         WHERE item_id = ? AND status IN ('approved','on_loan','return_pending')`,
        itemId,
      );
      if ((committed?.n ?? 0) > 0) {
        throw conflict(
          "item_in_use",
          "This item is promised or out on loan. You can remove it once it's back.",
        );
      }
    }

    if (status !== "listed") {
      // Waiting requesters are told straight away rather than left hanging.
      const waiting = ctx.db.all<{ id: number; borrower_id: number }>(
        "SELECT id, borrower_id FROM loans WHERE item_id = ? AND status = 'requested'",
        itemId,
      );
      const stamp = now();
      for (const loan of waiting) {
        ctx.db.run(
          `UPDATE loans SET status = 'declined', decline_reason = ?, decided_at = ?, updated_at = ?
           WHERE id = ? AND status = 'requested'`,
          "The owner is no longer lending this item.",
          stamp,
          stamp,
          loan.id,
        );
        notify(
          ctx,
          loan.borrower_id,
          "request_declined",
          `${item.title} is no longer available`,
          "The owner stopped lending it, so your request was closed.",
          loan.id,
        );
      }
    }

    ctx.db.run("UPDATE items SET status = ?, updated_at = ? WHERE id = ?", status, now(), itemId);
    audit(ctx, userId, `item.${status}`, "item", itemId);
  });
}
