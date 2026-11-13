import { z } from "zod";
import {
  AREAS,
  CATEGORY_IDS,
  CONDITION_IDS,
  LIMITS,
  MAX_DAYS_OPTIONS,
  PICKUP_SPOTS,
} from "../shared/constants.ts";

// Every request body is validated here before it reaches a service. Unknown
// fields are dropped, text is trimmed, and choices must come from fixed lists.

/** Trimmed single-line or multi-line text with control characters removed. */
const text = (max: number, tooLong: string) =>
  z
    .string({ error: "This is required." })
    .transform((v) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().max(max, tooLong));

const firstName = text(LIMITS.firstName, `Keep your first name under ${LIMITS.firstName} letters.`).pipe(
  z
    .string()
    .min(1, "Enter your first name.")
    .regex(/^[\p{L}][\p{L}\p{M}' -]*$/u, "Use letters only for your first name."),
);

const email = z
  .string({ error: "Enter your campus email." })
  .trim()
  .toLowerCase()
  .max(254, "That email is too long.")
  .email("Enter a valid email address, like name@algomau.ca.");

const area = z.enum(AREAS, { error: "Choose your general area." });

export const signUpSchema = z.object({
  firstName,
  email,
  password: z
    .string({ error: "Choose a password." })
    .min(LIMITS.passwordMin, `Use at least ${LIMITS.passwordMin} characters for your password.`)
    .max(LIMITS.passwordMax, "That password is too long."),
  area,
});

export const signInSchema = z.object({
  email,
  password: z.string({ error: "Enter your password." }).min(1, "Enter your password.").max(LIMITS.passwordMax),
});

export const profileSchema = z.object({ firstName, area });

const photoId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{10,40}$/, "That photo isn't valid.")
  .nullable()
  .default(null);

export const itemSchema = z.object({
  title: text(LIMITS.title, `Keep the name under ${LIMITS.title} characters.`).pipe(
    z.string().min(2, "Give your item a short name."),
  ),
  description: text(LIMITS.description, `Keep the description under ${LIMITS.description} characters.`).default(""),
  category: z.enum(CATEGORY_IDS, { error: "Choose a category." }),
  pickupSpot: z.enum(PICKUP_SPOTS, { error: "Choose a pick-up spot." }),
  maxDays: z
    .number({ error: "Choose how long it can be borrowed." })
    .refine((n) => (MAX_DAYS_OPTIONS as readonly number[]).includes(n), "Choose how long it can be borrowed."),
  photoId,
});

export const itemStatusSchema = z.object({
  status: z.enum(["listed", "paused", "removed"]),
});

const day = z.string({ error: "Choose a day." }).regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a day.");

export const loanRequestSchema = z.object({
  itemId: z.number().int().positive(),
  startDate: day,
  endDate: day,
  message: text(LIMITS.message, `Keep your note under ${LIMITS.message} characters.`).default(""),
});

export const declineSchema = z.object({
  reason: text(LIMITS.note, `Keep your note under ${LIMITS.note} characters.`).default(""),
});

export const checkSchema = z.object({
  condition: z.enum(CONDITION_IDS, { error: "Choose how the item looks." }),
  note: text(LIMITS.note, `Keep your note under ${LIMITS.note} characters.`).default(""),
  photoId,
});

export const browseSchema = z.object({
  q: z.string().max(60).optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  available: z.enum(["1"]).optional(),
});

export const facilitatorSettingsSchema = z.object({
  simulator: z.boolean().optional(),
  newAccountChain: z.enum(["on", "off", "alternate"]).optional(),
});

export const chainToggleSchema = z.object({ showChain: z.boolean() });
