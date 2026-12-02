// Shapes of the JSON the API returns. Imported by both server and client so the
// two cannot drift apart.

import type { CategoryId, ConditionId } from "./constants.ts";

export type ItemStatus = "listed" | "paused" | "removed";

/**
 * A loan is one borrowing of one item by one person. Its status is the single
 * source of truth for where that borrowing is in its life cycle.
 *
 *   requested ─▶ approved ─▶ on_loan ─▶ return_pending ─▶ completed
 *       │            │           └──────────────────────────▲ (owner confirms directly)
 *       ├▶ declined  └▶ cancelled
 *       └▶ cancelled
 */
export type LoanStatus =
  | "requested"
  | "approved"
  | "declined"
  | "cancelled"
  | "on_loan"
  | "return_pending"
  | "completed";

export type CheckStage = "pickup" | "return" | "received";

export interface PersonSummary {
  id: number;
  firstName: string;
  area: string;
}

/** What other members may see about a person. Never includes email. */
export interface PersonProfile extends PersonSummary {
  listedCount: number;
  lentCount: number;
  borrowedCount: number;
  returnedCount: number;
  /** Titles of what they share now, so an owner can judge a cheap-for-expensive swap. */
  listedTitles: string[];
  /** Requests and loans they have open as a borrower right now. */
  openBorrowCount: number;
  memberSince: string;
}

export interface Me extends PersonSummary {
  email: string;
  showChain: boolean;
  listedCount: number;
  /** The pay-it-forward rule: true once the person has at least one listed item. */
  canBorrow: boolean;
  openBorrowCount: number;
}

export type AvailabilityState = "available" | "reserved" | "on_loan" | "paused" | "removed";

export interface Availability {
  state: AvailabilityState;
  /** Last day of the current booking (YYYY-MM-DD) when reserved or on loan. */
  until: string | null;
  overdue: boolean;
}

export interface ItemSummary {
  id: number;
  title: string;
  category: CategoryId;
  pickupSpot: string;
  maxDays: number;
  photoId: string | null;
  status: ItemStatus;
  availability: Availability;
  owner: PersonSummary;
  isMine: boolean;
}

export type RequestBlock =
  | "own_item"
  | "need_listing"
  | "already_requested"
  | "not_listed"
  | "too_many_open";

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface ItemDetail extends ItemSummary {
  description: string;
  ownerProfile: PersonProfile;
  /** Dates already taken by approved or active loans. */
  bookedRanges: DateRange[];
  /** The viewer's own open request or loan for this item, if any. */
  myOpenLoanId: number | null;
  request: { allowed: boolean; blockedBy: RequestBlock | null };
  /** Only present for the owner. */
  code: string | null;
  pendingRequestCount: number | null;
  timesLent: number;
}

export interface MyItem extends ItemSummary {
  pendingRequestCount: number;
  timesLent: number;
}

export interface ConditionCheck {
  stage: CheckStage;
  condition: ConditionId;
  note: string;
  photoId: string | null;
  byFirstName: string;
  createdAt: string;
}

export interface Loan {
  id: number;
  status: LoanStatus;
  role: "borrower" | "lender";
  item: {
    id: number;
    title: string;
    category: CategoryId;
    photoId: string | null;
    pickupSpot: string;
  };
  owner: PersonSummary;
  borrower: PersonProfile;
  startDate: string;
  endDate: string;
  message: string;
  declineReason: string;
  cancelledBy: "borrower" | "lender" | null;
  requestedAt: string;
  decidedAt: string | null;
  pickedUpAt: string | null;
  returnedAt: string | null;
  completedAt: string | null;
  overdue: boolean;
  needsMyAction: boolean;
  checks: ConditionCheck[];
}

export interface Notice {
  id: number;
  kind: string;
  title: string;
  body: string;
  loanId: number | null;
  createdAt: string;
  read: boolean;
}

export interface Summary {
  /** Loans waiting on this person, split by the role they play in them. */
  actionCount: number;
  borrowingActionCount: number;
  lendingActionCount: number;
  unreadCount: number;
  latestNoticeId: number;
}

export interface ChainLink {
  loanId: number;
  itemTitle: string;
  category: CategoryId;
  ownerFirstName: string;
  borrowerFirstName: string;
  when: string;
  /** What the borrower's own items went on to do for others afterwards. */
  onward: ChainLink[];
}

export interface ChainView {
  enabled: boolean;
  /** Each time one of my items helped someone, and where that favour went next. */
  given: ChainLink[];
  /** Each time someone else's item helped me. */
  received: ChainLink[];
  peopleHelped: number;
  onwardCount: number;
}

export interface Meta {
  emailDomains: string[];
  demo: boolean;
  simulator: boolean;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

export interface FacilitatorState {
  simulator: boolean;
  newAccountChain: "on" | "off" | "alternate";
  counts: { accounts: number; sampleMembers: number; items: number; loans: number };
  accounts: { id: number; firstName: string; showChain: boolean; createdAt: string }[];
}
