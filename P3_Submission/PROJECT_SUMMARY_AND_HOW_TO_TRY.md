# Borrow It Forward — Complete Project Summary & How to Try Everything

**Course:** COSC 2596 — Interaction Design and Testing (Group 09)  
**Team:** Ankit Kharel, Rachit Ranabhat, Raish Mulmi, Tarang Rana, Vidhi Vidhi  
**Institution:** Algoma University (Brampton Campus)  

---

## 1. What the App Is About

**Borrow It Forward** is a mobile-friendly and desktop-responsive web platform that lets students on Algoma University's Brampton campus borrow rarely used items (drills, luggage scales, board games, camping gear, moving dollies, kitchen appliances) instead of buying them for one-time use.

### Core Interaction Model: *"Return the item, forward the favour"*
- **List before you borrow:** Before a user can request any item, they must have at least one active item of their own listed for others to borrow.
- **No direct repayment:** You never owe the specific person who lent to you. Items always go back to their owners; what moves forward is the willingness to share.
- **Pay-it-forward chain (`Forward` tab):** Makes an otherwise invisible contribution visible (e.g., *"Your luggage scale helped Maya → Maya's tent helped James"*).

---

## 2. Everything We Have Done So Far (P1 → P2 → P3)

### A. Full-Stack Working Prototype
- **Frontend:** React 19, TypeScript, Vite, React Router, TanStack Query, custom CSS design tokens (`src/styles/tokens.css`, `src/styles/app.css`).
- **Responsive Mobile + PC Web UI:**
  - **Mobile (`< 860px`):** Single-column layout, 48 px touch targets, sticky bottom tab bar.
  - **Desktop / PC (`>= 860px`):** Left sidebar navigation (`248px`), 2-column card grids on Browse/Activity/My Items, wrapped category chips, and a 2-column Welcome landing page.
- **Backend & Database:** Node.js + Express + TypeScript + SQLite (`server/db/migrations/001_init.sql`) with 8 tables (`users`, `sessions`, `items`, `loans`, `condition_checks`, `photos`, `notifications`, `audit_log`), salted `scrypt` password hashing, session cookies, CSRF origin/header checks, and database triggers/constraints that prevent double-booking or illegal state transitions.

### B. Core Features Implemented
1. **Campus Accounts & Privacy:** Sign-up requires an `@algomau.ca` email. Public profiles show only a **first name** and **general Brampton area** (never email addresses).
2. **Browse, Search & Filters:** Keyword search, 8 category chips (`Tools`, `Travel`, `Games`, `Outdoors`, `Moving`, `Kitchen`, `Study`, `Other`), and an **"Only show items available now"** toggle.
3. **List-Before-You-Borrow Enforcement:** Enforced on the server and explained on the item page; newcomers are guided to list an item and returned straight back to the item they wanted.
4. **Full Loan Lifecycle:** `requested → approved → on_loan → return_pending → completed` (plus `declined` and `cancelled`), with a cap of **3 open borrows** and per-item max days (1–7 days).
5. **Trust & Condition Checks:** Owners see the borrower's sharing history before approving/declining; pickup and return each record a condition rating, note, and optional photo.
6. **Forward Chain View & A/B Study Toggle:** Shows how your shared items helped others onward, toggleable per account (`Always`, `Never`, `Alternate`) on `/facilitator` for P1's exploratory comparison.
7. **Item Tags & Scanner:** Printable QR code + 8-character code per item (`ItemTag.tsx`), plus a `/scan` screen to look up items by code or camera.
8. **Solo-Testable Sample Community (`server/services/simulator.ts`):** 7 fictional sample members and 16 seeded items that auto-reply within seconds so a single participant can complete every flow alone.

### C. P2 User Testing Plan & Review Revisions (`P2_Submission/`)
Created `P2_Report_and_User_Testing_Plan.md` (plus `.pdf`, `.docx`, and `Data_Collection_Sheet.csv`), and revised them after instructor feedback:
- Narrowed target sample to **10–12 Algoma Brampton students only** (excluding staff/faculty to reduce demographic noise).
- Anchored the screener timeframe to the **current or previous academic term (~4 months)**.
- Justified **20–30 minute sessions** with an explicit time budget.
- Rewrote exit interview questions to be **open-ended** (no Yes/No on chain impact) and **negatively framed** for adoption (*"What would stop you from actually using this..."*) to reduce agreement bias.
- Defined **Error Count** operationally (validation errors or verbalized wrong paths, excluding intentional first-turn exploration).

### D. Bug Fixes & Verification
- **Fixed Task 1 blocker:** Added a sample-owned **Compact luggage scale** (owned by Liam) in `server/db/seed.ts` so solo participants get automatic approval (while keeping Priya's **Digital luggage scale** for Demo B and the P1 chain).
- **Fixed facilitator reset:** Resetting sample data now turns the simulator back on if it was switched off.
- **Fixed post-decline stall:** Declining or timing out an incoming request now triggers a fresh request from another sample member.
- **Verified:** `npm run typecheck`, `npm run lint`, and `npm test` (**36/36 unit/API/simulator tests passing**; `npm run test:e2e` verified **118/118 browser & WCAG 2.2 checks** on the UI build).

---

## 3. How to Run & Try Everything

### Start the App
```bash
npm install        # first time only
npm run demo       # builds client + starts server at http://localhost:3000
```
The terminal prints:
- **PC URL:** `http://localhost:3000`
- **Same Wi-Fi URL (for phones):** `http://<your-ip>:3000`
- **Facilitator PIN:** 6-digit PIN (changes each start unless `FACILITATOR_PIN` is set in `.env`)
- **Demo accounts:** `priya@algomau.ca` and `sam@algomau.ca` (password: `borrow-demo-2026`)

### Try Flow A: Solo Participant Path (~3 minutes)
1. Open `http://localhost:3000/welcome` → **Create an account** (any first name, any `@algomau.ca` email, 8+ char password, any Brampton area).
2. Read **How it works** → **Start browsing**.
3. Search `luggage scale` → open **Compact luggage scale** (or **Cordless drill**) → see the **"List one item of your own first"** rule.
4. Click **List an item to borrow**, fill in a title/category/pickup spot → **List item** (you land back on the item).
5. Click **Request to borrow** → **Send request**. Wait ~6 seconds → it auto-approves.
6. Click **I've picked it up** → choose condition → **Confirm pick-up**. Then **I've returned it** → **Mark as returned**. Wait ~6 seconds → **Returned and complete**.
7. Open **Activity → Lending** (badge shows an incoming request from a sample member for your item). Open it, inspect *"About [Name]"*, click **Approve**. Wait ~18 seconds for auto-pickup & auto-return → click **I have it back**.
8. Open **Forward** to see your pay-it-forward chain.

### Try Flow B: Two-Person Real-Time Demo
1. Open a normal browser window (`priya@algomau.ca`) and a private/incognito window (`sam@algomau.ca`), password `borrow-demo-2026`.
2. As Sam, list one item, then request Priya's **Digital luggage scale**.
3. Watch Priya's screen receive the live notification, approve Sam's request, and complete pickup/return across both windows.

### Try Flow C: QR Tags & Facilitator Tools
- **Tags:** Open **My items** → tap your item → **Item tag and QR code** → copy the 8-character code → go to **Browse → Scan tag** and type the code to jump straight to that item.
- **Facilitator (`/facilitator`):** Enter the console PIN to **Reset to sample data**, toggle **Sample members reply automatically**, or switch **New account chain view** (`Always`, `Never`, `Alternate`).

### Run Automated Checks
- `npm run check` — typecheck + lint + 36 API/rule/simulator tests
- `npm run build && npm run test:e2e` — 118-check Edge browser walkthrough (accessibility, tap targets, 320 px, 200% text, two-user flow)
