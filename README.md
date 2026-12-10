# Borrow It Forward

A working, mobile-friendly web prototype for COSC 2596 (Group 09). People on campus borrow things
they only need once and lend things they rarely use. The rule that makes it "pay it forward": you
list one item of your own before you borrow, and you never owe the person who lent to you.

Everything in it is sample data. No real items change hands.

## What it does

- Sign up with a campus email; profiles show only a first name and a general area.
- Browse, search and filter items; see at a glance whether each is available.
- **List before you borrow**: enforced by the server and explained where it applies.
- Request an item for chosen days; the owner sees the borrower's sharing history and approves or
  declines.
- Confirm pick-up and return, each with a condition check (rating, note, optional photo).
- **Forward**: the pay-it-forward chain ("your luggage scale helped Maya → Maya's tent helped James").
- Activity with what needs you, what is in progress, and updates as they happen.
- Item tags: a printable QR code and typed code that open the item's page.
- A **sample community** that replies on its own, so one test participant can finish every flow
  without a facilitator stepping in.
- A facilitator page to reset between participants and set the chain-view study condition.

## Run it

Needs [Node.js](https://nodejs.org) 22.13 or newer (built with 24). Nothing else to install: the
database is a file created on first start.

```bash
cd Borrow_it_Forward
npm install
npm run demo        # builds the app, then starts it on http://localhost:3000
```

The console prints the address, the same address for phones on the same Wi-Fi, the facilitator PIN
and the two demo accounts.

| Command | What it does |
| --- | --- |
| `npm run demo` | Build, then start. Use this for demos and test sessions. |
| `npm start` | Start without rebuilding. |
| `npm run dev` | Development: live-reloading app on http://localhost:5173, API on 3000. |
| `npm test` | 34 API, rules, permissions and colour-contrast tests. |
| `npm run test:e2e` | Browser walkthrough in Microsoft Edge (run `npm run build` first). |
| `npm run check` | Type-check, lint and `npm test`. |
| `npm run db:reset` | Restore the sample data (the facilitator page does the same). |

### On a phone

Connect the phone to the same Wi-Fi as the computer and open the "same Wi-Fi" address from the
console. Everything works over that connection except the camera scanner: browsers only allow
camera access over HTTPS or on `localhost`. Typing the tag's code always works.

### Configuration

Optional. Copy `.env.example` to `.env` to change the port, allowed email domain, facilitator PIN
or how fast sample members reply. Every setting has a safe default.

## Try it in two minutes

1. Open the app and create an account (any name, an address ending `@algomau.ca`, any password of
   8+ characters).
2. Open an item. The app explains you need to list one first; do that.
3. Request the item. A sample owner approves within a few seconds.
4. Confirm pick-up, then return it.
5. Open **Activity → Lending**: a sample member has asked for your item. Approve, wait, confirm
   it's back.
6. Open **Forward** to see the chain.

`docs/DEMO_GUIDE.md` has the full script, including a two-person demo.

## Project layout

```
server/     API and rules (Express, TypeScript)
  db/         schema migration, sample data
  services/   accounts, items, loans, chain, photos, sample community
  routes.ts   every endpoint; schemas.ts validates every request body
src/        Web app (React, TypeScript)
  screens/    one file per screen
  components/ buttons, sheets, toasts, icons
  styles/     design tokens and component styles
shared/     Types and constants used by both sides
tests/      API tests, contrast test, browser walkthrough (e2e/)
docs/       Design, architecture, security, test report, screenshots
data/       Created at run time: database and uploaded photos (not committed)
```

## Documents

| File | Contents |
| --- | --- |
| `docs/PROJECT_STATUS.md` | What was built, what was verified, what is left. Start here. |
| `docs/DEMO_GUIDE.md` | Demo and test-session script. |
| `docs/HCI_DESIGN_RATIONALE.md` | Design decisions tied to the course lectures. |
| `docs/DESIGN_SYSTEM.md`, `docs/USER_FLOWS.md` | Visual system; task flows and the loan state machine. |
| `docs/ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/TECH_DECISIONS.md` | Engineering. |
| `docs/SECURITY.md` | Threat model, what is implemented and tested, what is not. |
| `docs/TEST_REPORT.md` | What was run and the results. |
| `docs/RESEARCH.md` | Sources consulted and how they shaped the design. |

## Limitations

This is a course prototype, not a service ready for real use. The main gaps: email addresses are
not verified, there is no password reset, camera scanning has not been tried on a real phone, no
real screen reader or real participants have used it yet, and it is not deployed anywhere. The full
list is in `docs/PROJECT_STATUS.md`.
