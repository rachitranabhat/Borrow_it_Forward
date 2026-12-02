import type { Me, PersonProfile } from "../../shared/types.ts";
import { notFound } from "../lib/errors.ts";
import type { Ctx } from "./context.ts";

interface ProfileRow {
  id: number;
  first_name: string;
  area: string;
  created_at: string;
  listed_count: number;
  lent_count: number;
  borrowed_count: number;
  returned_count: number;
}

// Counts are the "visible lending history" from P1: enough for an owner to
// judge a request, without exposing who the person dealt with.
const PROFILE_SQL = `
  SELECT u.id, u.first_name, u.area, u.created_at,
    (SELECT COUNT(*) FROM items i WHERE i.owner_id = u.id AND i.status = 'listed') AS listed_count,
    (SELECT COUNT(*) FROM loans l JOIN items i ON i.id = l.item_id
      WHERE i.owner_id = u.id AND l.picked_up_at IS NOT NULL) AS lent_count,
    (SELECT COUNT(*) FROM loans l
      WHERE l.borrower_id = u.id AND l.picked_up_at IS NOT NULL) AS borrowed_count,
    (SELECT COUNT(*) FROM loans l
      WHERE l.borrower_id = u.id AND l.status = 'completed') AS returned_count
  FROM users u WHERE u.id = ?`;

export function getProfile(ctx: Ctx, userId: number): PersonProfile {
  const row = ctx.db.get<ProfileRow>(PROFILE_SQL, userId);
  if (!row) throw notFound("person");
  return {
    id: row.id,
    firstName: row.first_name,
    area: row.area,
    listedCount: row.listed_count,
    lentCount: row.lent_count,
    borrowedCount: row.borrowed_count,
    returnedCount: row.returned_count,
    listedTitles: ctx.db
      .all<{ title: string }>(
        "SELECT title FROM items WHERE owner_id = ? AND status = 'listed' ORDER BY created_at LIMIT 5",
        userId,
      )
      .map((item) => item.title),
    openBorrowCount: openBorrowCount(ctx, userId),
    memberSince: row.created_at,
  };
}

export function listedCount(ctx: Ctx, userId: number): number {
  return (
    ctx.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM items WHERE owner_id = ? AND status = 'listed'",
      userId,
    )?.n ?? 0
  );
}

/** Requests and loans this person currently has open as a borrower. */
export function openBorrowCount(ctx: Ctx, userId: number): number {
  return (
    ctx.db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM loans
       WHERE borrower_id = ? AND status IN ('requested','approved','on_loan','return_pending')`,
      userId,
    )?.n ?? 0
  );
}

export function getMe(ctx: Ctx, userId: number): Me {
  const row = ctx.db.get<{
    id: number;
    email: string;
    first_name: string;
    area: string;
    show_chain: number;
  }>("SELECT id, email, first_name, area, show_chain FROM users WHERE id = ?", userId);
  if (!row) throw notFound("account");
  const listed = listedCount(ctx, userId);
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    area: row.area,
    showChain: row.show_chain === 1,
    listedCount: listed,
    canBorrow: listed > 0,
    openBorrowCount: openBorrowCount(ctx, userId),
  };
}

export function updateMe(ctx: Ctx, userId: number, input: { firstName: string; area: string }): Me {
  ctx.db.run(
    "UPDATE users SET first_name = ?, area = ? WHERE id = ?",
    input.firstName,
    input.area,
    userId,
  );
  return getMe(ctx, userId);
}
