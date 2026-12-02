import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Checks the design tokens themselves against WCAG 2.2 contrast minimums, so a
// future colour change that makes text hard to read fails the build.

const css = readFileSync("src/styles/tokens.css", "utf8");
const token = (name: string): string => {
  const match = css.match(new RegExp(`--${name}: *(#[0-9a-fA-F]{6})`));
  assert.ok(match, `token --${name} not found`);
  return match[1]!;
};

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// [text, background, minimum ratio]
const TEXT_PAIRS: [string, string, number][] = [
  ["ink", "bg", 4.5],
  ["ink", "surface", 4.5],
  ["ink-2", "bg", 4.5],
  ["ink-2", "surface", 4.5],
  ["ink-2", "surface-sunk", 4.5],
  ["ink-on-accent", "accent", 4.5],
  ["ink-on-accent", "accent-press", 4.5],
  ["accent-ink", "bg", 4.5],
  ["accent-ink", "surface", 4.5],
  ["accent-ink", "accent-soft", 4.5],
  ["accent-2-ink", "accent-2-soft", 4.5],
  ["accent-2-ink", "surface", 4.5],
  ["accent-2-ink", "bg", 4.5],
  ["good-ink", "good-bg", 4.5],
  ["wait-ink", "wait-bg", 4.5],
  ["info-ink", "info-bg", 4.5],
  ["muted-ink", "muted-bg", 4.5],
  ["alert-ink", "alert-bg", 4.5],
  ["danger", "surface", 4.5],
  ["danger", "bg", 4.5],
  ["surface", "danger", 4.5],
  // Non-text: control borders and focus ring need 3:1 against what is around them.
  ["line-strong", "surface", 3],
  ["line-strong", "bg", 3],
  ["accent", "bg", 3],
  ["accent", "surface", 3],
];

test("design tokens meet WCAG 2.2 contrast minimums", () => {
  const report: string[] = [];
  for (const [fg, bg, min] of TEXT_PAIRS) {
    const ratio = contrast(token(fg), token(bg));
    report.push(`${fg} on ${bg}: ${ratio.toFixed(2)}:1 (min ${min}:1)`);
    assert.ok(ratio >= min, `${fg} on ${bg} is ${ratio.toFixed(2)}:1, below ${min}:1`);
  }
  if (process.env.PRINT_CONTRAST) for (const line of report) console.log(line);
});
