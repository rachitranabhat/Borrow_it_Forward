import { randomBytes, randomInt, createHash } from "node:crypto";

export const now = (): string => new Date().toISOString();

/** Local calendar day as YYYY-MM-DD, optionally shifted by whole days. */
export function localDate(offsetDays = 0, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** Number of calendar days a loan covers, counting both the first and last day. */
export function daysInclusive(start: string, end: string): number {
  const [ys, ms, ds] = start.split("-").map(Number) as [number, number, number];
  const [ye, me, de] = end.split("-").map(Number) as [number, number, number];
  const ms1 = Date.UTC(ys, ms - 1, ds);
  const ms2 = Date.UTC(ye, me - 1, de);
  return Math.round((ms2 - ms1) / 86_400_000) + 1;
}

export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");

export const randomToken = (bytes = 32): string => randomBytes(bytes).toString("base64url");

// No 0/O, 1/I/L or U: codes stay readable when typed by hand from a tag.
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Opaque 8-character item code. Carries no information about the item or owner. */
export function randomItemCode(): string {
  let code = "";
  for (let i = 0; i < 8; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** Accepts "k7qm-3xtp", a tag URL ending in the code, or stray spaces. */
export function normaliseItemCode(input: string): string | null {
  const tail = input.trim().split(/[/?#=]/).filter(Boolean).pop() ?? "";
  const code = tail.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 8) return null;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null;
  return code;
}

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
export const escapeLike = (value: string): string => value.replace(/[\\%_]/g, (m) => `\\${m}`);
