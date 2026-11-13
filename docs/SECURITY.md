# Security and privacy

This describes what is actually implemented and how it was checked. It is a course prototype:
the last section lists what would have to change before real people's data went into it.

## What is being protected

- Accounts: email, password, session.
- Items and loans: only the owner changes an item; only the two people in a loan see or act on it.
- The integrity of the lending record: no double booking, no skipped steps, no forged approvals.
- Privacy: other members see a first name and a general area, nothing else.

## Who might attack, and how

| Threat | Example |
| --- | --- |
| Another member | Editing someone's item, approving their own request, reading other people's loans by guessing ids |
| A visitor with no account | Calling the API directly, guessing passwords or tag codes |
| A malicious web page | Making a signed-in member's browser send requests (CSRF), or injecting script (XSS) |
| A malicious upload | A file that is not really an image |
| Honest mistakes | Double taps, stale screens, two people acting at once |

## Controls in place

### Authentication and sessions

- Passwords hashed with **scrypt** (Node `crypto`, N = 2^17, r = 8, p = 1, 16-byte random salt),
  the OWASP Password Storage Cheat Sheet minimum for scrypt. Parameters are stored with each hash.
- Sign-in gives the same message and takes the same time for an unknown email and a wrong
  password (a decoy hash is verified when the email is unknown).
- Session token: 32 random bytes in a cookie that is `HttpOnly` (scripts cannot read it),
  `SameSite=Lax`, 7-day expiry. The database stores only the token's SHA-256 hash.
- A new session id on every sign-in; sign-out deletes the session on the server.
- Sign-up is limited to the configured campus email domain.
- 10 sign-in/sign-up attempts per minute per address; 600 API calls per minute overall.

### Authorization (checked on the server, on every request)

- Every `/api` route except sign-up, sign-in, sign-out and `/meta` requires a valid session.
- Item changes: `ownedItem()` refuses anyone but the owner (403).
- Loans: `loadForParticipant()` returns "not found" to anyone outside the loan, so ids cannot be
  probed. Each action then checks the caller's role: only the owner approves, declines or
  confirms the return; only the borrower picks up or returns.
- The list-before-you-borrow rule and the open-borrow limit are enforced in `requestLoan()`.
- Photos: a member can fetch their own uploads, photos of listed items, and condition photos of
  loans they are part of. Nothing else.
- The chain view returns nothing for accounts in the "no chain" condition, even by direct API call.
- Refused actions are written to the audit log.

### Request integrity

- **CSRF**: every state-changing request must carry a custom header and, when the browser states
  an origin, it must be this site. There is no CORS allowance for other origins. Combined with
  `SameSite=Lax` cookies.
- **Injection**: every SQL statement is a prepared statement with bound parameters. Search input
  has its `LIKE` wildcards escaped.
- **Validation**: every request body goes through a zod schema: types, lengths, fixed choice
  lists; unknown fields are dropped (a client cannot set `owner_id` or `status`).
- **XSS**: React escapes all text; the app never uses `dangerouslySetInnerHTML`. A Content
  Security Policy allows scripts only from this site (`script-src 'self'`), forbids framing and
  plugins.
- **Headers** (helmet): CSP, `X-Content-Type-Options: nosniff`, frame protection, same-origin
  referrer policy; camera allowed only for this site, microphone and location denied.
- Bodies are capped at 20 KB (JSON) and 2 MB (photos).

### Transaction integrity

- Each state change is one database transaction with a conditional update, so repeated taps,
  stale screens and simultaneous actions resolve to exactly one winner (see `DATABASE_DESIGN.md`).
- Constraints and triggers refuse impossible states even if application code were wrong.
- `audit_log` records sign-ins (including failures), every loan step, item changes, refused
  actions and facilitator actions.

### Uploads

- JPEG only, verified by the file's signature bytes, not by its name or declared type. The client
  re-encodes every picture before upload, which also strips GPS and other camera metadata.
- Stored under a random server-chosen name outside the web root; served only through an
  authenticated endpoint that looks the id up in the database (no path is built from user input).

### Item tags (QR)

- The code is 8 random characters and carries no information. The QR holds only a link to it.
- Looking up a code requires a session and returns only the item id. It grants nothing: the
  borrowing rule and all permissions still apply. Lookups are limited to 30 per minute.

### Privacy

- Collected: first name, campus email, password, general area. No phone number, address, student
  number or location.
- Shown to others: first name, general area, and counts (items listed, times lent/borrowed).
  Email is never included in any reply about another person.
- Pick-up happens at a fixed list of public campus spots; there is no free-text address field.

### Secrets and errors

- Configuration comes from environment variables; `.env.example` contains no secrets; `.env` and
  `data/` are git-ignored. There are no third-party API keys in the project.
- Unexpected errors are logged on the server and reported to the client as a generic message.

## How it was tested

`npm test` (see `TEST_REPORT.md`) includes: every protected endpoint refusing an unauthenticated
call; a second user failing to edit, pause or remove another's item; a non-participant getting 404
on every loan action; a borrower failing to approve or confirm their own loan; missing CSRF header
and foreign origin refused; SQL-injection strings in search and tag lookup; non-image and oversized
uploads refused; photos not readable by non-participants; path traversal in the photo id; ten
simultaneous identical requests creating one loan; two racing approvals producing one winner;
direct invalid writes rejected by the database. The browser walkthrough confirms the CSP blocks an
injected script and that other people's edit screens, tags and loans are closed in the interface.

## Not production-ready: known gaps

| Gap | Risk | What production needs |
| --- | --- | --- |
| **Email is not verified** | Anyone can sign up with any `@algomau.ca` address, including someone else's. The "campus trust boundary" is not real yet. | Verification email or campus single sign-on |
| No password reset, no change-password | Locked-out users cannot recover | Reset flow via verified email |
| Sign-up says when an email is already registered | Reveals who has an account | Neutral message plus email |
| Plain HTTP in the local demo | Traffic, including passwords, is readable on the same network | TLS everywhere, `COOKIE_SECURE=true` |
| Rate limits are per process and per IP | Reset on restart; shared Wi-Fi shares a limit | Shared store, per-account lockouts |
| Facilitator PIN is 6 digits with 30 tries/minute | Brute-forceable in days; it can wipe all data | Real admin accounts, or remove the page |
| Demo accounts with a documented password | Known credentials | `SEED_DEMO_ACCOUNTS=false` |
| `style-src 'unsafe-inline'` in the CSP | Weaker protection against injected styles | Remove the remaining inline styles |
| Unattached uploads are never cleaned up; no malware scan | Disk use; untrusted files at rest | Scheduled cleanup, scanning, object storage |
| No moderation, reporting or blocking | Abuse between members has no remedy | Reporting flow and admin tools |
| No formal penetration test or dependency monitoring | Unknown unknowns | Both, before launch |
| Dev-only advisory (`minimatch` via the linter) | Not shipped to users | Update when the linter releases a fix |
