# Architecture

## Shape

```
 Phone or laptop browser                    One Node.js process
┌──────────────────────────┐   HTTPS/HTTP  ┌──────────────────────────────────────────┐
│ React app (src/)         │ ─────────────▶│ Express                                  │
│  screens → api.ts        │  JSON /api/*  │  helmet headers · CSRF guard · rate limit│
│  polls every 3–5 s       │◀───────────── │  routes.ts → schemas.ts (validation)     │
└──────────────────────────┘  session      │        ↓                                 │
                              cookie       │  services/  (all rules and permissions)  │
                                           │        ↓                                 │
                                           │  db/connection.ts → SQLite file          │
                                           │  services/simulator.ts (timer, 2 s)      │
                                           └──────────────────────────────────────────┘
                                             data/borrow-it-forward.db, data/uploads/
```

One server, one port, one database file. In demo mode the server also delivers the built web app,
so there is a single origin and nothing to configure. In development Vite serves the app and
forwards `/api` to the server.

## Layers and what each may do

| Layer | Files | Responsibility |
| --- | --- | --- |
| Screens | `src/screens/*` | Show state, collect input, call `api.ts`. No rules are decided here; buttons are hidden or explained based on what the server reports (`request.blockedBy`, `needsMyAction`, `status`). |
| API client | `src/api.ts` | One typed function per endpoint; turns failures into `ApiError` carrying the server's message. |
| HTTP | `server/routes.ts`, `server/http.ts` | Authentication (`requireUser`), CSRF guard, rate limits, input parsing, status codes. No SQL. |
| Validation | `server/schemas.ts` | A zod schema per request body. Unknown fields are dropped, choices come from fixed lists. |
| Services | `server/services/*` | Every business rule and every permission check, inside database transactions. The only code that writes. |
| Data | `server/db/*` | Connection wrapper (prepared statements only), migrations, sample data. Constraints and triggers repeat the critical rules. |
| Shared | `shared/*` | TypeScript types for API replies and the fixed lists (categories, pick-up spots, areas). Imported by both sides so they cannot drift. |

The client is deliberately untrusted: every rule shown in the interface is enforced again in a
service, and the most important ones a third time in the database.

## Request life cycle (example: approve a request)

1. `POST /api/loans/42/approve` with the session cookie and the `X-Requested-With` header.
2. `csrfGuard` checks the header and origin; `requireUser` resolves the cookie to a user id.
3. `approveLoan(ctx, userId, 42)` opens a transaction, loads the loan only if the caller is one of
   its two participants, checks the caller is the owner, checks the status is still `requested`
   and the days are still free, then runs a conditional `UPDATE … WHERE status = 'requested'`.
4. Overlapping requests from other people are declined in the same transaction and each person is
   notified.
5. A notification and an audit row are written; the transaction commits; the reply is the loan as
   it now stands.

If two approvals race, SQLite runs the transactions one after the other. The second finds the
status changed (or the days taken) and gets a 409 with a plain-language message.

## Live updates

The app polls: a small summary every 4 s on every signed-in screen (drives the tab badge and the
"something happened" messages), an open loan every 3 s until it is finished, lists every 5–15 s.
Polling was chosen over WebSockets because it needs no extra infrastructure, survives a phone
sleeping and waking, and the latency is fine for person-to-person hand-offs. A real deployment
with many users would move to server-sent events or push notifications.

## The sample community

`services/simulator.ts` runs every 2 s and looks for things a fictional member should do: answer a
request, pick up, bring back, confirm, ask for a newcomer's first listing, and pass the favour on.
It calls the same service functions as a real tap, as that sample member, so all rules apply. It
keeps no state in memory; a restart loses nothing. It never acts for a real account, and the
facilitator can switch it off.

## What a production version would change

| Prototype | Production |
| --- | --- |
| SQLite file, single process | PostgreSQL, several instances behind a load balancer |
| Sessions and rate limits in this process | Shared session store / rate-limit store |
| Email domain check only | Verified email (or campus single sign-on), password reset |
| Photos on local disk | Object storage with signed URLs, malware scanning |
| Polling | Server-sent events or push notifications |
| Plain HTTP on a LAN | HTTPS everywhere, `COOKIE_SECURE=true`, HSTS |
| Sample community simulator | Removed |

The service layer and schema are written so that this swap touches `db/connection.ts`, the SQL
dialect and deployment config, not the rules.
