# Technical decisions

Each decision lists what was chosen, what it was weighed against, and why.

## 1. A mobile-friendly web app, not a native or Expo app

**Chosen:** a responsive web app that runs in any phone or laptop browser.

P1 commits to "a working, mobile-friendly web prototype". Beyond that commitment:

| | Web app | Expo / React Native |
| --- | --- | --- |
| Participant starts a test session | Opens a link | Installs Expo Go or a build |
| Works on the lab laptop and any phone | Yes | Needs a device or emulator per platform |
| iOS build without a Mac | Not needed | Needed for a standalone build |
| Camera QR scanning | Works over HTTPS; typed code otherwise | Works |
| P2 "prototype URL (optional)" | Natural fit | Not applicable |

Usability testing with 10 participants on whatever phone they carry is the purpose of this
prototype, and nothing in P1 needs a native-only capability. One codebase, no installs.

## 2. One custom server (Node + Express), not a hosted backend

**Chosen:** a small Express API in TypeScript.
**Weighed against:** Supabase (hosted PostgreSQL with row-level security).

Supabase would be a reasonable production choice, but it needs a cloud account and keys that were
not available, and test sessions on campus Wi-Fi should not depend on an outside service. The
rules here (list before borrow, date conflicts, auto-declining competing requests, the simulator)
are multi-step transactions that are clearer as ordinary server code than as SQL policies. A local
server also gives the facilitator a one-tap reset.

Express 4 was chosen for being stable, widely understood and enough for ~25 endpoints.

## 3. SQLite through Node's built-in driver

**Chosen:** SQLite, using `node:sqlite` (ships with Node 22.13+/24).
**Weighed against:** PostgreSQL; SQLite via `better-sqlite3`.

- The data is relational with real integrity needs (foreign keys, unique and check constraints,
  triggers, transactions). SQLite provides all of them.
- Zero setup: the database is one file, created on first start. Any teammate can run the project
  with `npm install`.
- The built-in driver has no native add-on to compile, which is the usual way a Node project
  fails to install on Windows.
- Trade-off: `node:sqlite` is still labelled a release candidate in Node's documentation, so its
  API could shift slightly. It is wrapped in one file (`server/db/connection.ts`), so replacing it
  is a contained change.
- Trade-off: one writer at a time. Irrelevant at this scale, and it makes concurrent actions easy
  to reason about.

## 4. React + Vite + TypeScript, plain CSS

- React with React Router and TanStack Query: mainstream, well documented, and Query's polling and
  cache invalidation handle "the other person just acted" with little code.
- TypeScript end to end, with API types shared between server and client (`shared/types.ts`).
- Plain CSS with custom properties instead of a component library or Tailwind: the design system
  is small, and owning every pixel made it possible to hit the touch-target, contrast and
  reduced-motion requirements exactly. No UI library to fight or to explain in the report.
- Native HTML controls wherever they exist (`<dialog>`, date inputs, selects, radio buttons). They
  bring keyboard support, screen-reader semantics and the platform's familiar pickers for free.

## 5. Cookie sessions, not JWTs in local storage

An opaque random token in an `HttpOnly`, `SameSite=Lax` cookie; only its SHA-256 hash is stored.
Page scripts cannot read it, sign-out really ends it on the server, and there is no token format
to get wrong. Details in `SECURITY.md`.

## 6. Polling, not WebSockets

See `ARCHITECTURE.md`. Simpler, robust to phones sleeping, good enough for hand-offs between people.

## 7. QR codes as an extra, typed code as the baseline

P1 does not mention QR codes; the brief for this build did. They are included as a small,
self-contained feature: a printable tag whose QR holds a link with the item's opaque code. The
scanner uses the camera with `jsQR` (works in every browser, unlike the `BarcodeDetector` API,
which Safari does not ship enabled). Both libraries load only when those screens are opened.

## 8. The sample community simulator

P2 requires that participants complete flows without facilitator help, and P1 promises sample
users. Borrowing needs a second party, so fictional members respond automatically. It is clearly
labelled in the interface, can be switched off, and is the main thing that would be removed for
real use.

## 9. Things deliberately left out

| Left out | Why |
| --- | --- |
| Ownership transfer / "pass it forward" of the item itself | Contradicts P1: "Items still go back to their owners; what moves forward is the willingness to share." P1 rejected give-away as "a one-time transfer of ownership". |
| Payments, deposits, insurance, delivery | Out of scope in P1. |
| In-app chat | Not in P1. A note on the request and a fixed public pick-up spot cover the hand-off, and chat would add moderation and privacy questions. |
| Borrowing limits by category | P1 lists this as one option to explore for value mismatch. The prototype implements the other two (owner approval, visible lending history) plus a simple cap of 3 open borrows, and leaves category limits for after testing shows whether they are needed. |
| Dark mode | Would double the contrast verification work; not needed to test the concept. |

## Dependencies

Runtime: `express`, `helmet`, `zod`, `react`, `react-dom`, `react-router`, `@tanstack/react-query`,
`qrcode`, `jsqr`. Nine packages, all widely used. Passwords use Node's own `crypto.scrypt`.
`npm audit --omit=dev` reports no known vulnerabilities at the time of writing.
