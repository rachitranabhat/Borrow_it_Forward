# Progress log

Newest entry last.

## Scope

This log covers **the working prototype only**. The P2 report pieces (user testing plan, consent
form, scripts, data sheets) were prepared separately in `P2_Submission/`.

## Milestones

1. **Reviewed the course material.** P1 proposal, P2 instructions and Lectures 1–8. Key decision:
   P1 does not describe QR tags, "I need it / I'm finished / Pass it forward", or ownership
   transfer, so those early ideas were dropped or kept only as small extras. P1 commits to list-before-you-borrow, timed requests, owner approval,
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
      HCI rationale, research, test report, demo guide, project status

## Not done (see `PROJECT_STATUS.md` sections 7–8)

- [ ] Check on real phones, with a screen reader, in Safari/Firefox
- [ ] Camera scanning tried on a real device
- [ ] Pilot with 1–2 people
- [ ] Public URL (optional in P2)

## Before making changes

`npm install`, then `npm run check` and `npm run build && npm run test:e2e` should all pass before
any change. The e2e run rewrites `docs/screenshots/`.
