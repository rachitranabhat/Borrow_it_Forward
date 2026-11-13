# Test report

Run on 12 Nov 2026, Windows 11, Node 24.11, Microsoft Edge (headless) for browser tests.

## Summary

| Check | Command | Result |
| --- | --- | --- |
| Type checking (client, server, tests) | `npm run typecheck` | **Pass**, 0 errors |
| Linting | `npm run lint` | **Pass**, 0 errors, 0 warnings |
| API, rules, permissions, concurrency, contrast | `npm test` | **Pass**, 34 of 34 |
| Production build | `npm run build` | **Pass** |
| Browser walkthrough (phone-sized, two users) | `npm run test:e2e` | **Pass**, 118 of 118 checks |
| Migration on an empty database | part of every test run | **Pass** |
| Real start-up (`npm start`), page and API reachable | manual | **Pass** |
| Runtime dependency audit | `npm audit --omit=dev` | **Pass**, 0 known vulnerabilities |

Not run: tests on a physical phone, camera scanning, a real screen reader, any session with real
participants. See "Could not be run" below.

## What the automated tests cover

### `npm test` (34 tests; each file starts the real server with its own temporary database)

**Accounts and sessions**
- Non-campus email, short password and unknown area are refused.
- Sign up → profile → sign out; the old cookie no longer works on the server.
- Wrong password and unknown email give the same reply.
- An email registers once (case-insensitive). Sample members cannot be signed in to.
- Passwords are stored as salted scrypt hashes.
- 23 protected endpoints each refuse a visitor with no session (401).
- State-changing requests without the app's header, or from a foreign origin, are refused (403).

**The list-before-you-borrow rule**
- A newcomer cannot request until they list an item; then they can.
- Someone who is borrowing cannot pause or remove their only listing.
- A fourth open borrow is refused.

**Items**
- A second user cannot edit, pause or remove another user's item (403, item unchanged, attempt
  audited).
- Invalid listing input is refused; unknown fields (`owner_id`, `status`) are ignored.
- Search treats `%`, `_` and quotes as plain text (SQL-injection string returns nothing).
- No email appears in item detail; the tag code is given only to the owner.

**Borrowing, end to end, two users plus a stranger**
- Own item refused; past dates, reversed dates, too many days and an impossible date refused.
- Duplicate request refused and points at the existing one.
- The stranger gets 404 for the loan and for all six actions on it.
- The borrower cannot approve or confirm the return; the owner cannot confirm pick-up or return.
- Repeated approve / return / confirm are refused cleanly (409) and change nothing.
- Item shows "on loan" to others; cannot be cancelled or removed while out.
- Completed loan: three condition checks, item available again, counts and chain updated, five
  audit rows in order.
- Decline and cancel rules, including the owner backing out of an approval.
- Removing an item closes its waiting requests and hides it.

**Double booking and simultaneous actions**
- Approving one request declines an overlapping one and leaves a non-overlapping one alone.
- Two approvals sent at the same moment for the same days: exactly one succeeds.
- Ten identical requests sent at the same moment: exactly one is created.
- Direct database writes of an illegal transition, an invalid status, a self-borrow and an
  unknown user are all rejected by constraints or triggers.

**Tags**
- A code (any case, with or without the dash) finds its item; it grants no permissions.
- Unknown, malformed and injection-style codes are rejected.

**Photos**
- HTML, an executable header, a wrong declared type and an oversized file are refused.
- A photo is readable by its uploader, by members once attached to a listed item, and by nobody
  else before that. Path traversal in the id fails. Another person's photo cannot be attached.

**Chain and study condition**
- The seeded chain matches P1's example (scale → Maya → tent → James → …).
- Accounts in the no-chain condition receive no chain data from the API. "Alternate" alternates.

**Sample community** (own database)
- A lone participant can borrow and return; their first listing is requested, borrowed, returned
  and an onward link appears. It can be switched off.

**Facilitator**
- Missing or wrong PIN refused. Reset restores exactly the sample data and signs everyone out.

**Design tokens**
- 22 colour pairs meet WCAG 2.2 contrast minimums (this caught one border colour at 2.99:1, since
  fixed).

### `npm run test:e2e` (118 checks in a real browser, 390×844 touch viewport)

A first-time participant's journey, driven through visible labels and roles (so missing accessible
names fail the test): welcome → sign-up with errors → explainer → browse, search, empty result,
filters → the rule → list an item (form survives leaving and returning) → request (Escape closes
the sheet and returns focus; a double tap creates one request) → status changes on its own →
pick-up with condition check → return → complete → lending: badge, borrower summary, approve,
confirm it's back → Forward chain → tag and code, invalid code, QR link → confirm-before-remove →
sign out.

Then two browsers at once: wrong password; photo upload; Sam requests Priya's item; Priya gets a
live message and approves; Sam's screen updates; Sam cancels and Priya's screen updates; Sam is
shut out of Priya's edit screen, tag and loan. Then the facilitator page: wrong PIN, study
condition, reset, and a new account with no Forward tab.

On 23 screens and sheets it also runs:

| Inspection | Result |
| --- | --- |
| axe-core, WCAG 2.0/2.1/2.2 A and AA rules | 0 violations |
| Every visible control at least 44×44 px | Pass |
| No sideways scrolling | Pass |

Plus: visible keyboard focus; five main screens fit 320 px width; Browse fits at 200% text size;
animations are off under reduced motion; an injected script is blocked by the content security
policy; no errors in the browser console.

Screenshots from this run are in `docs/screenshots/` (27 images).

## Problems the tests found, and what was done

| Found by | Problem | Fix |
| --- | --- | --- |
| axe | Detail lists were not valid definition lists (icon placed between `<dl>` and `<dt>`) | Icon moved inside the `<dt>` |
| Target-size check | Message dismiss button 42×36; segmented tabs 42 px high | Raised to 44 px |
| Walkthrough | Filter checkbox and chips flickered back for a moment after a tap | Filters now answer from local state |
| Walkthrough | A newcomer arriving from a deep link skipped the explainer | Explainer always shown first, then continues to the link |
| Contrast test | Control border 2.99:1 on the page background | Darkened to 3.65:1 |
| Screenshots (by eye) | "Needs your reply" looked like an error; the rule explanation sat below the fold; tab labels overlapped at 200% text; unclear tools icon | New "your turn" tone; explanation moved under the title; label size capped; icon replaced |
| API tests | Sample members could be tied up by unanswered requests | They withdraw after 30 minutes |
| Dependency audit | High-severity advisory in the validation library | Upgraded to the patched version |

## Could not be run in this environment

| Not tested | Why | Risk and how to close it |
| --- | --- | --- |
| **Real participants** | None were available; nothing here is a usability finding | The P2 sessions. All HCI claims are design intent until then |
| **A physical iPhone or Android phone** | No device attached | Layout was tested in Edge's phone emulation only. Try both platforms before sessions: safe-area spacing, the date picker, keyboard covering fields |
| **Camera QR scanning** | Needs a camera and HTTPS or localhost | The scanner code has never read a real code. Typed entry and the QR link are tested. Try on a laptop webcam at `localhost` |
| **Printing the tag** | No printer | Print CSS is untested on paper |
| **Screen readers (VoiceOver, TalkBack, NVDA)** | Not available here | Automated checks find only some accessibility problems; reading order and announcements need a manual pass |
| **Safari and Firefox** | Only Edge (Chromium) was driven | `<dialog>`, `:has()` and `color-mix()` are used; all are supported in current Safari and Firefox, but this was not verified here |
| **Slow or dropped connections** | Not simulated | Error and retry states exist and were exercised only through refused requests |
| **Load** | Out of scope | Single process, SQLite: fine for a class, not sized for more |
| **Penetration testing** | Out of scope | See `SECURITY.md` |
| **`npm run dev` hot-reload mode** | The built app was tested instead | Low risk; standard Vite proxy set-up |
