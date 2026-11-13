# Design system

The visual language is calm and plain: warm off-white background, white cards, one green accent,
system type, generous spacing. It borrows the conventions of current iPhone apps (large titles, a
bottom tab bar, sheets, grouped lists) without copying any Apple interface.

Everything below is defined once in `src/styles/tokens.css` and used through
`src/styles/app.css` and `src/components/ui.tsx`.

## Principles

1. **One primary action per screen**, in the same place: a full-width button in a bar at the
   bottom of pushed screens (the thumb zone).
2. **Status is always words + icon + colour**, never colour alone.
3. **Content first.** No gradients, no decorative imagery, almost no shadow.
4. **Colour means something.** Green is "act here / you are here". Red is only for destructive
   actions and overdue.
5. **Native controls** for dates, selects, radios, checkboxes and dialogs.

## Colour

Contrast ratios are computed by `tests/contrast.test.ts` and must pass for the build's tests to pass.

| Token | Value | Use | Contrast |
| --- | --- | --- | --- |
| `--bg` | `#f6f5f1` | Page background | |
| `--surface` | `#ffffff` | Cards, lists, inputs | |
| `--surface-sunk` | `#efeee9` | Thumbnails, segmented track | |
| `--ink` | `#1b1d1f` | Text | 15.5:1 on bg, 16.9:1 on surface |
| `--ink-2` | `#555b61` | Secondary text | 6.3:1 on bg, 6.9:1 on surface |
| `--accent` | `#0b6b5a` | Primary button, selected chip, focus ring | white text on it 6.4:1; 5.9:1 against bg |
| `--accent-ink` | `#085446` | Links, quiet buttons, current tab | 8.1:1 on bg |
| `--line` | `#dddbd3` | Card borders, dividers (decorative) | |
| `--line-strong` | `#7b8086` | Input and control borders | 3.7:1 on bg, 4.0:1 on surface (needs 3:1) |
| `--danger` | `#b3261e` | Destructive buttons, errors, count badges | 6.5:1 on surface |

Status tones (tint + text):

| Tone | Text on tint | Meaning | Example |
| --- | --- | --- | --- |
| good | 6.8:1 | Fine, available | "Available" |
| wait | 7.3:1 | Waiting on someone else | "Waiting for Daniel" |
| info | 7.5:1 | In use | "On loan until Nov 14" |
| muted | 7.2:1 | Finished or inactive | "Returned", "Paused" |
| alert | 6.8:1 | Problem | "Overdue" |
| action | 6.4:1 (white on accent) | Your turn | "Needs your reply" |

WCAG 2.2 AA asks for 4.5:1 for text and 3:1 for control boundaries and focus indicators.

## Type

System font stack (San Francisco on Apple devices, Segoe UI on Windows, Roboto on Android). Sizes
are in `rem`, so the reader's text-size setting is respected.

| Token | Size | Use |
| --- | --- | --- |
| `--text-large` | 28 px, bold | Screen title |
| `--text-title` | 20 px, semibold | Section and sheet titles |
| `--text-body` | 17 px | Body, inputs, buttons |
| `--text-small` | 15 px | Secondary lines, hints |
| `--text-caption` | 13 px | Captions, pills |

Inputs are 17 px so iOS does not zoom the page when a field is focused. Text is sentence case,
with no all-caps labels.

## Space and shape

4-point scale: 4, 8, 12, 16, 20, 24, 32, 40. Page gutter 16. Corner radius: 8 (small), 14
(buttons, inputs), 20 (cards), full (pills, chips). Content column max 560 px, centred on wide
screens.

## Touch targets

Apple's Human Interface Guidelines ask for 44×44 pt; Material Design for 48×48 dp; WCAG 2.2 AA
(2.5.8) for at least 24×24 CSS px. The system uses the strictest:

| Control | Size |
| --- | --- |
| Buttons, inputs, selects | 48 px high |
| Chips, segmented tabs, icon buttons, back button | 44 px high or more |
| List rows | 76 px (56 px for simple rows); the whole row is the target |
| Tab bar items | 60 px high, one fifth of the width |

The browser walkthrough measures every visible control on 20+ screens and fails if any is under
44×44 px (links inside a sentence are exempt, as in WCAG).

## Components

| Component | Notes |
| --- | --- |
| **Button** | `primary` (one per screen), `secondary`, `quiet`, `danger`, `danger-quiet`. Busy state shows a spinner and a changed label ("Sending"), ignores further taps, and stays focusable. |
| **Field** | Label above, hint below, error replaces the hint with an icon and red text and is announced. Optional fields say "(optional)"; required is the default. |
| **Chips** | Single choice from a few options (category filter, loan length). Radio buttons underneath. |
| **Option cards** | A choice that needs explaining (condition check). |
| **Segmented control** | Switch between views of the same thing (Borrowing / Lending / Updates), with counts. |
| **List row** | Thumbnail, title, one secondary line, status pill, chevron when it leads somewhere. |
| **Pill** | Status: icon + words on a tone. |
| **Banner** | A loan's status: headline (where things stand) and one sentence (what happens next, and who does it). |
| **Note** | Inline guidance or a blocked-action explanation. |
| **Sheet** | Modal for a short task or a confirmation. Native `<dialog>`: focus is trapped, Escape closes, focus returns to the opener. |
| **Toast** | Brief confirmation or error above the bottom bar, announced politely, with a "View" link when it refers to something. At most two at once. |
| **Top bar / Footer bar** | Pushed screens: "Back" (icon and word) top left; primary action bottom. |
| **Tab bar** | Up to five top-level places with icon and label; current place in accent and bolder; count badge on Activity. |
| **Steps** | A loan's five steps with done / next / not yet, each with its time. |

## Icons

One set, 24 px grid, 1.75 px rounded stroke, drawn inline as SVG (`components/Icon.tsx`). Every
icon sits beside a text label and is hidden from screen readers. The wrench is from the Lucide set
(ISC licence); the rest are drawn for this project.

## States every screen handles

| State | Pattern |
| --- | --- |
| Loading | Skeleton rows for lists; spinner with a label for a single thing |
| Empty | Icon, one-line title, one sentence, and the action that fixes it |
| Error | "That didn't load", the reason, "Try again" |
| No results | What was searched for, and "Clear search and filters" |
| Blocked | A note saying why and a button for what to do instead |
| Success | Toast, and the screen itself shows the new state |

## Motion

Sheets and toasts ease in over 240 ms; buttons press in 140 ms; a loan's status banner pulses once
when the other person acts. With "reduce motion" switched on, all durations are 0.

## Accessibility requirements (and where they are checked)

| Requirement | Check |
| --- | --- |
| Text contrast ≥ 4.5:1, controls ≥ 3:1 | `tests/contrast.test.ts` |
| No WCAG 2.2 A/AA violations detectable automatically | axe-core on 20+ screens in `tests/e2e/run.ts` |
| Targets ≥ 44×44 px | measured in the walkthrough |
| Visible focus ring on everything | 3 px accent outline; checked in the walkthrough |
| Every input has a label; errors are tied to their field | axe + role/label selectors in the walkthrough |
| Works at 320 px width and with 200% text | walkthrough |
| Honours reduced motion | walkthrough |
| Status not by colour alone | by construction (pill = icon + words) |

Not yet checked with a real screen reader or by people with disabilities: see `TEST_REPORT.md`.
