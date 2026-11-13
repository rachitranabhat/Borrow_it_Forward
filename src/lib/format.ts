import type { Availability, Loan } from "../../shared/types.ts";
import type { IconName } from "../components/Icon.tsx";

/** Today (or today + n days) as YYYY-MM-DD in the device's own time zone. */
export function localDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const next = new Date(y, m - 1, d + days);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

export function daysInclusive(start: string, end: string): number {
  const [ys, ms, ds] = start.split("-").map(Number) as [number, number, number];
  const [ye, me, de] = end.split("-").map(Number) as [number, number, number];
  return Math.round((Date.UTC(ye, me - 1, de) - Date.UTC(ys, ms - 1, ds)) / 86_400_000) + 1;
}

const dayFormat = new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric" });
const shortFormat = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-CA", { hour: "numeric", minute: "2-digit" });

function parseDay(date: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** "Today", "Tomorrow" or "Fri, Nov 14": words people use, not ISO dates. */
export function friendlyDay(date: string): string {
  if (date === localDate()) return "Today";
  if (date === localDate(1)) return "Tomorrow";
  if (date === localDate(-1)) return "Yesterday";
  return dayFormat.format(parseDay(date));
}

export function dayRange(start: string, end: string): string {
  if (start === end) return friendlyDay(start);
  return `${friendlyDay(start)} – ${friendlyDay(end)}`;
}

export const shortDay = (date: string): string => shortFormat.format(parseDay(date));

/** A timestamp as "Today, 2:15 p.m." or "Nov 3". */
export function friendlyTime(iso: string): string {
  const date = new Date(iso);
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (day === localDate()) return `Today, ${timeFormat.format(date)}`;
  if (day === localDate(-1)) return `Yesterday, ${timeFormat.format(date)}`;
  return shortFormat.format(date);
}

export const dayCount = (n: number): string => (n === 1 ? "1 day" : `${n} days`);
export const times = (n: number): string => (n === 1 ? "once" : `${n} times`);
export const possessive = (name: string): string => (name.endsWith("s") ? `${name}'` : `${name}'s`);

export type Tone = "good" | "wait" | "info" | "muted" | "alert" | "action";

export interface StatusLook {
  label: string;
  tone: Tone;
  icon: IconName;
}

/** Availability as text + icon + tone. Colour is never the only signal. */
export function availabilityLook(a: Availability): StatusLook {
  switch (a.state) {
    case "available":
      return { label: "Available", tone: "good", icon: "check-circle" };
    case "reserved":
      return { label: a.until ? `Reserved until ${shortDay(a.until)}` : "Reserved", tone: "wait", icon: "clock" };
    case "on_loan":
      return a.overdue
        ? { label: "On loan · back soon", tone: "info", icon: "arrow-up-right" }
        : { label: a.until ? `On loan until ${shortDay(a.until)}` : "On loan", tone: "info", icon: "arrow-up-right" };
    case "paused":
      return { label: "Paused", tone: "muted", icon: "pause" };
    default:
      return { label: "Removed", tone: "muted", icon: "x-circle" };
  }
}

export interface LoanLook extends StatusLook {
  /** One sentence: where things stand. */
  headline: string;
  /** One sentence: what happens next and who does it. */
  next: string;
}

/** Everything the interface says about a loan's status, from the viewer's side. */
export function loanLook(loan: Loan): LoanLook {
  const owner = loan.owner.firstName;
  const borrower = loan.borrower.firstName;
  const item = loan.item.title;
  const mine = loan.role === "borrower";

  switch (loan.status) {
    case "requested":
      return mine
        ? {
            label: `Waiting for ${owner}`,
            tone: "wait",
            icon: "clock",
            headline: `Request sent to ${owner}`,
            next: `${owner} will approve or decline. You'll see the answer here.`,
          }
        : {
            label: "Needs your reply",
            tone: "action",
            icon: "bell",
            headline: `${borrower} would like to borrow this`,
            next: "Approve or decline the request.",
          };
    case "approved":
      return mine
        ? {
            label: "Approved · pick up",
            tone: "action",
            icon: "check-circle",
            headline: `${owner} said yes`,
            next: `Meet ${owner} at ${loan.item.pickupSpot}, then confirm you have the item.`,
          }
        : {
            label: "Waiting for pick-up",
            tone: "wait",
            icon: "clock",
            headline: `You approved ${possessive(borrower)} request`,
            next: `Meet ${borrower} at ${loan.item.pickupSpot}. ${borrower} confirms the pick-up.`,
          };
    case "on_loan":
      if (loan.overdue) {
        return mine
          ? {
              label: "Overdue · return it",
              tone: "alert",
              icon: "alert",
              headline: `The ${item} was due ${friendlyDay(loan.endDate).toLowerCase()}`,
              next: `Please take it back to ${owner} and mark it returned.`,
            }
          : {
              label: "Overdue",
              tone: "alert",
              icon: "alert",
              headline: `${borrower} still has your ${item}`,
              next: `It was due ${friendlyDay(loan.endDate).toLowerCase()}. When you have it back, confirm here.`,
            };
      }
      return mine
        ? {
            label: `You have it · due ${shortDay(loan.endDate)}`,
            tone: "info",
            icon: "arrow-down-left",
            headline: `You have the ${item}`,
            next: `Return it to ${owner} by ${friendlyDay(loan.endDate).toLowerCase()}, then mark it returned.`,
          }
        : {
            label: `With ${borrower} · due ${shortDay(loan.endDate)}`,
            tone: "info",
            icon: "arrow-up-right",
            headline: `${borrower} has your ${item}`,
            next: `It's due back ${friendlyDay(loan.endDate).toLowerCase()}.`,
          };
    case "return_pending":
      return mine
        ? {
            label: `Waiting for ${owner}`,
            tone: "wait",
            icon: "clock",
            headline: "You marked it returned",
            next: `${owner} will confirm they have it back.`,
          }
        : {
            label: "Confirm it's back",
            tone: "action",
            icon: "bell",
            headline: `${borrower} says your ${item} is back`,
            next: "Check it over and confirm you have it.",
          };
    case "completed":
      return {
        label: "Returned",
        tone: "muted",
        icon: "check",
        headline: "Returned and complete",
        next: mine ? `Thanks for returning it to ${owner}.` : `Your ${item} helped ${borrower}.`,
      };
    case "declined":
      return {
        label: "Declined",
        tone: "muted",
        icon: "x-circle",
        headline: mine ? `${owner} couldn't lend it this time` : "You declined this request",
        next: loan.declineReason || (mine ? "You can ask for other dates or look for a similar item." : ""),
      };
    case "cancelled":
    default: {
      const byMe = (loan.cancelledBy === "borrower") === mine;
      const other = mine ? owner : borrower;
      return {
        label: "Cancelled",
        tone: "muted",
        icon: "x-circle",
        headline: byMe ? "You cancelled this" : `${other} cancelled this`,
        next: "",
      };
    }
  }
}
