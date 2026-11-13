import type { CategoryId } from "../../shared/constants.ts";
import type { ChainLink, ChainView } from "../../shared/types.ts";
import type { Ctx } from "./context.ts";

interface LinkRow {
  loan_id: number;
  item_title: string;
  category: CategoryId;
  owner_id: number;
  owner_first_name: string;
  borrower_id: number;
  borrower_first_name: string;
  picked_up_at: string;
}

const LINK_SELECT = `
  SELECT l.id AS loan_id, i.title AS item_title, i.category,
         o.id AS owner_id, o.first_name AS owner_first_name,
         b.id AS borrower_id, b.first_name AS borrower_first_name,
         l.picked_up_at
  FROM loans l
  JOIN items i ON i.id = l.item_id
  JOIN users o ON o.id = i.owner_id
  JOIN users b ON b.id = l.borrower_id
  WHERE l.picked_up_at IS NOT NULL`;

const MAX_DEPTH = 3;
const MAX_BRANCHES = 3;

/**
 * The pay-it-forward chain from P1: "your luggage scale helped Maya → Maya's
 * tent helped James". A link is a loan that was actually picked up. From each
 * link we follow what the borrower's own items did for other people afterwards.
 * Only first names and item titles are used, the same details members already
 * see on listings.
 */
function onwardFrom(
  ctx: Ctx,
  lenderId: number,
  after: string,
  depth: number,
  seen: Set<number>,
): ChainLink[] {
  if (depth > MAX_DEPTH) return [];
  const rows = ctx.db.all<LinkRow>(
    `${LINK_SELECT} AND o.id = ? AND l.picked_up_at > ? ORDER BY l.picked_up_at LIMIT ?`,
    lenderId,
    after,
    MAX_BRANCHES,
  );
  const links: ChainLink[] = [];
  for (const row of rows) {
    if (seen.has(row.loan_id)) continue;
    seen.add(row.loan_id);
    links.push(toLink(row, onwardFrom(ctx, row.borrower_id, row.picked_up_at, depth + 1, seen)));
  }
  return links;
}

function toLink(row: LinkRow, onward: ChainLink[]): ChainLink {
  return {
    loanId: row.loan_id,
    itemTitle: row.item_title,
    category: row.category,
    ownerFirstName: row.owner_first_name,
    borrowerFirstName: row.borrower_first_name,
    when: row.picked_up_at,
    onward,
  };
}

function countLinks(links: ChainLink[]): number {
  return links.reduce((sum, link) => sum + 1 + countLinks(link.onward), 0);
}

export function getChain(ctx: Ctx, userId: number): ChainView {
  const enabled =
    ctx.db.get<{ show_chain: number }>("SELECT show_chain FROM users WHERE id = ?", userId)
      ?.show_chain === 1;
  // Participants in the "no chain" study condition get nothing, even if they
  // call the API directly.
  if (!enabled) return { enabled: false, given: [], received: [], peopleHelped: 0, onwardCount: 0 };

  const seen = new Set<number>();
  const givenRows = ctx.db.all<LinkRow>(
    `${LINK_SELECT} AND o.id = ? ORDER BY l.picked_up_at DESC LIMIT 20`,
    userId,
  );
  for (const row of givenRows) seen.add(row.loan_id);
  const given = givenRows.map((row) =>
    toLink(row, onwardFrom(ctx, row.borrower_id, row.picked_up_at, 2, seen)),
  );

  const received = ctx.db
    .all<LinkRow>(`${LINK_SELECT} AND b.id = ? ORDER BY l.picked_up_at DESC LIMIT 20`, userId)
    .map((row) => toLink(row, []));

  return {
    enabled: true,
    given,
    received,
    peopleHelped: new Set(givenRows.map((r) => r.borrower_id)).size,
    onwardCount: given.reduce((sum, link) => sum + countLinks(link.onward), 0),
  };
}
