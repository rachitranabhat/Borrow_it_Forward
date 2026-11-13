// Values shared by the server (validation) and the client (labels, pickers).

export const CATEGORIES = [
  { id: "tools", label: "Tools" },
  { id: "travel", label: "Travel" },
  { id: "games", label: "Games" },
  { id: "outdoors", label: "Outdoors" },
  { id: "moving", label: "Moving" },
  { id: "kitchen", label: "Kitchen" },
  { id: "study", label: "Study" },
  { id: "other", label: "Other" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

/** Public, on-campus places to hand items over. Sample labels for the prototype. */
export const PICKUP_SPOTS = [
  "Library entrance",
  "Student lounge",
  "Main lobby",
  "Cafeteria seating area",
  "Residence lobby",
] as const;

/** Profiles show only a first name and one of these general areas (P1: privacy). */
export const AREAS = [
  "On campus",
  "Downtown Brampton",
  "North Brampton",
  "South Brampton",
  "East Brampton",
  "West Brampton",
  "Outside Brampton",
] as const;

export const MAX_DAYS_OPTIONS = [1, 2, 3, 5, 7] as const;

export const CONDITIONS = [
  { id: "good", label: "Looks good", hint: "As described, nothing to report" },
  { id: "worn", label: "Some wear", hint: "Works, with marks or wear worth noting" },
  { id: "problem", label: "There's a problem", hint: "Damaged, incomplete, or not working" },
] as const;
export type ConditionId = (typeof CONDITIONS)[number]["id"];
export const CONDITION_IDS = CONDITIONS.map((c) => c.id) as [ConditionId, ...ConditionId[]];

/** Fairness limit explored in P1: how many borrows one person can have open at once. */
export const MAX_OPEN_BORROWS = 3;

/** How far ahead a borrow can start. */
export const MAX_ADVANCE_DAYS = 30;

export const LIMITS = {
  firstName: 30,
  title: 60,
  description: 500,
  message: 300,
  note: 300,
  passwordMin: 8,
  passwordMax: 128,
} as const;

/** Items the prototype does not accept (P1 scope). Shown on the listing form. */
export const NOT_ALLOWED_NOTE =
  "Please don't list expensive electronics, tools that need safety training, medical devices, or personal-care items.";

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Other";
}
