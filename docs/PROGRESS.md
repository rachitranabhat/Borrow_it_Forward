# Progress log

Newest entry last. Read this first if work is resumed after an interruption.

## Scope decision

The request for this session was narrowed to **the working prototype only**. The P2 report pieces
(user testing plan, consent form, scripts, data sheets, `P2_Submission/`) were intentionally **not**
produced.

## Milestones

1. **Read the brief.** P1 proposal, P2 instructions and Lectures 1–8 read. Key correction to the
   starting brief: P1 does not describe QR tags, "I need it / I'm finished / Pass it forward", or
   ownership transfer. P1 commits to list-before-you-borrow, timed requests, owner approval,
   pick-up and return with a condition check, and a pay-it-forward chain view; items always go back
   to their owners. The build follows P1.
2. **Research.** Notes and sources in `RESEARCH.md`.
3. **Architecture chosen.** One Node/Express server + SQLite (Node's built-in driver) + React/Vite
   client, all TypeScript. Reasons in `TECH_DECISIONS.md`.
4. **Server complete.** Schema and migration, services, API routes, facilitator tools.
5. **Client complete.** Design tokens, components, 15 screens.
6. **Verified.** 34 API/unit tests and a 118-check browser walkthrough pass; problems found along
   the way are listed in `TEST_REPORT.md`.
7. **Documented.** README and everything in `docs/`.

## Checklist

- [x] Database schema, constraints, triggers, migration runner
- [x] Accounts, sessions, CSRF guard, rate limits
- [x] Items, loans state machine, chain view, photos, tag codes
- [x] Sample community simulator + facilitator reset / study condition
- [x] API tests (functional, permissions, concurrency)
- [x] Design system (tokens, components)
- [x] Screens: welcome, sign-in/up, how it works, browse, item, request, activity, loan, my items,
      item form, tag, scan, forward (chain), profile, facilitator
- [x] Browser end-to-end test + screenshots at phone size
- [x] Docs: README, architecture, database, tech decisions, security, design system, user flows,
      HCI rationale, research, test report, demo guide, final handoff

## Not done (see `FINAL_HANDOFF.md` sections 7–8)

- [ ] P2 user testing plan, consent form, scripts, data sheet, video, PDF report
- [ ] Check on real phones, with a screen reader, in Safari/Firefox
- [ ] Camera scanning tried on a real device
- [ ] Pilot with 1–2 people
- [ ] Public URL (optional in P2)

## To resume

`npm install`, then `npm run check` and `npm run build && npm run test:e2e` should all pass before
any change. The e2e run rewrites `docs/screenshots/`.
