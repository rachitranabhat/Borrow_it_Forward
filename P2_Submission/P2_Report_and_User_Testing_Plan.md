# P2: Prototype & User Testing Plan

**Course:** COSC 2596 — Interaction Design and Testing  
**Instructor:** Somang Nam  
**Team:** Group 09 — Ankit Kharel, Rachit Ranabhat, Raish Mulmi, Tarang Rana, Vidhi Vidhi  
**Institution:** Algoma University (Brampton Campus)  
**Project:** Borrow It Forward — Designing a Pay-It-Forward System for Sharing Rarely Used Items  

---

## 1. Prototype Building Journey & System Overview

### 1.1 Transition from P1 to Working Prototype
In P1, we established our core guiding question: *How can a pay-it-forward interaction model encourage people to share rarely used possessions while keeping borrowing simple, fair, and easy to understand?* Rather than building static mockups, our team built a **fully functional, interactive web prototype** (`Borrow It Forward`) with a real backend API, relational SQLite database, and responsive UI supporting both **mobile phones** (bottom tab bar, 48 px touch targets) and **desktop/PC browsers** (left sidebar navigation, multi-column item grid).

Key engineering and design milestones from P1 to P2:
1. **Defined rules & user flows:** Finalized the **"list before you borrow"** contribution-first rule, a cap of **3 open borrows**, per-item maximum borrow durations (1–7 days), and the loan lifecycle (`requested → approved → on_loan → return_pending → completed`, plus `declined` and `cancelled`).
2. **Built server-enforced architecture:** Implemented an Express + TypeScript API with `node:sqlite`, salted `scrypt` password hashing, session cookies, CSRF origin/header guards, and database triggers/constraints that prevent double-booking or illegal state transitions.
3. **Implemented P1 core features:**
   - **Campus-only accounts & privacy:** Sign-up requires an `@algomau.ca` email; public profiles display only a **first name** and **general Brampton area** (never email addresses).
   - **Browse, search & filter:** Real-time keyword search, category chips (Tools, Travel, Games, Outdoors, Moving, Kitchen, Study, Other), and an "available now" filter.
   - **List-before-you-borrow enforcement:** If a user has no active listing, the item detail page replaces the request button with a clear explanation and direct action to list an item first, then returns them to the item they wanted.
   - **Request, approval, pickup & return:** Borrowers pick dates within the owner's limit; owners review the borrower's sharing history before approving or declining; both sides confirm pickup and return with a **condition check** (rating, note, and optional photo).
   - **Pay-it-forward chain view (`Forward`):** Visualizes how a user's shared item helped someone and rippled onward (e.g., *"Your Digital luggage scale helped Maya → Maya's Camping tent helped James"*), matching our P1 example.
   - **Facilitator & solo-testing support:** Pre-loaded sample community (7 sample members and items) that automatically responds to requests and borrows a participant's newly listed item within seconds, enabling **independent task completion** without facilitator intervention. A `/facilitator` panel lets the researcher reset sample data between sessions and toggle the **Forward** chain view (`Always`, `Never`, or `Alternate`) to run P1's exploratory A/B comparison.
4. **Automated verification:** Verified with 34 API/rule/contrast unit tests and a 118-check headless browser walkthrough (Microsoft Edge) covering single-user and two-user flows, WCAG 2.2 A/AA accessibility (`axe-core`), 320 px narrow width, and 200% text scaling.

### 1.2 System Architecture Summary
- **Frontend:** React 19, TypeScript, Vite, React Router, TanStack Query, custom CSS design tokens (`src/styles/tokens.css`, `src/styles/app.css`) with adaptive mobile bottom-tab and desktop sidebar layouts.
- **Backend:** Node.js 24, Express, Zod request validation, SQLite (`server/db/migrations/001_init.sql`).
- **Running Locally for Sessions:** `npm run demo` builds and serves the prototype at `http://localhost:3000` (and over local Wi-Fi for mobile testing).

---

## 2. Participant Sampling & Recruitment Strategy

### 2.1 Target Sample Size & Group Assignment
- **Sample Size:** **10–12 distinct participants** (minimum 10 completed sessions).
- **Exploratory Comparison (from P1):** Using the `/facilitator` `Alternate` setting, **5 participants** will have the **Forward** pay-it-forward chain view enabled (`chain_on`), and **5 participants** will have it hidden (`chain_off`), allowing us to compare comprehension and self-reported willingness to keep sharing.

### 2.2 Eligibility & Screener Criteria
Participants must meet all of the following criteria:
1. Current **Algoma University (Brampton campus) student** (18+ years old). *(We intentionally scoped out staff and faculty for this study to keep the 10-participant sample homogeneous and avoid demographic noise across different schedules and borrowing habits.)*
2. Has needed an item for short-term/one-time use—or owned an unused item they could lend—within the **current or previous academic term (~4 months)**, ensuring recall is recent enough to reflect real campus needs.
3. Comfortable using a smartphone or laptop web browser in English.
4. Has **not** participated in building or pilot-testing the Borrow It Forward prototype.

### 2.3 Target Demographics & Session Scheduling
- **Recruitment channels:** In-person intercepts in the Algoma University Brampton student lounge and library common areas, course/club group chats, and peer referrals across different student programs (Computer Science, Business, Psychology, etc.) to avoid a purely technical sample.
- **Target mix:** 10–12 **undergraduate/graduate students** across varied years, programs, and commuting distances (on-campus/nearby Brampton vs. farther commuters).
- **Scheduling & 20–30 Minute Session Justification:** Individual in-person sessions are booked in 30-minute slots based on our task time budget (~4 min briefing/consent/pre-test, ~10–12 min for the 3 think-aloud tasks with ~6 s simulator replies, and ~6–8 min for SUS + exit interview = ~20–24 min total, leaving a short buffer for database reset via `/facilitator`).

---

## 3. Testing Protocol & Facilitator Guidelines

### 3.1 Session Setup Checklist (Before Participant Arrives)
1. Start the server (`npm run demo`).
2. Open `http://localhost:3000/facilitator`, enter the PIN, and click **Reset to sample data**.
3. Confirm **Sample members reply automatically** is **On** and **New account chain view** is set to **Alternate** (or note the assigned condition for this participant ID).
4. Close the `/facilitator` tab and open `http://localhost:3000/welcome` on the test device.
5. Prepare screen/audio recording (with consent) and open the **Data Collection Sheet** (`Data_Collection_Sheet.csv`).

### 3.2 Neutral Facilitator Rules
- **Think-aloud:** Ask the participant to speak their thoughts continuously (*"Tell me what you're looking at, what you expect to happen, and anything that feels confusing"*).
- **No leading hints:** Never point to buttons, name UI labels, or explain the pay-it-forward rule during tasks.
- **If stuck:** Wait 10–15 seconds before offering a neutral prompt (*"What would you try next if I weren't here?"*). Only intervene if the participant explicitly gives up, and record it as a **facilitator assist / task failure**.
- **Sample data reminder:** Remind the participant to use a made-up `@algomau.ca` email and password (no real personal credentials or real items are exchanged).

### 3.3 Facilitator Script

#### Welcome & Briefing (2 minutes)
> *"Hi [Name], thank you for helping us test Borrow It Forward. This is a class prototype for sharing rarely used items on campus. We are testing the website, not you—if something is confusing, that's valuable feedback for our design. There are no real items or payments involved, and everything you see is sample data. Please use a made-up `@algomau.ca` email when creating an account. As you go through the tasks, please think aloud and tell me what you're thinking. Before we start, please review and sign this consent form."*

#### Pre-Test Background Questions (2 minutes)
1. What is your role at Algoma University (student year/program or staff)?
2. In the past 6 months, have you bought an item you only needed once or twice (e.g., a tool, luggage scale, moving supplies)? If yes, what was it?
3. How comfortable are you using web apps on your phone or laptop (1 = not very, 5 = very comfortable)?

---

## 4. Informed Consent Form

**Project Title:** Borrow It Forward — Usability Evaluation (COSC 2596)  
**Research Team:** Group 09 (Ankit Kharel, Rachit Ranabhat, Raish Mulmi, Tarang Rana, Vidhi Vidhi), Algoma University  

- **Purpose:** You are invited to test an interactive web prototype designed for campus item sharing. Your feedback will help us evaluate usability and understand how people perceive a pay-it-forward borrowing rule.
- **Procedure:** The session takes about 20–30 minutes. You will create a sample account, complete three short tasks using a think-aloud approach, and answer a brief usability questionnaire and interview.
- **No Real Exchanges:** All items and community members in the prototype are fictional sample data. No real items, money, or personal contact details are exchanged.
- **Privacy & Confidentiality:** Do not enter your real password or sensitive personal information. Your session notes, screen/audio recording (if consented), and survey responses will be stored anonymously under a participant ID (e.g., `P01`) and used only for COSC 2596 coursework.
- **Voluntary Participation:** Participation is completely voluntary. You may pause, skip any question, or stop at any time without any penalty.

**Recording Permission (check one):**  
`[ ]` I consent to screen and audio recording for note-taking accuracy.  
`[ ]` I prefer written observation notes only (no recording).  

**Participant Name:** ________________________ **Signature:** ________________________ **Date:** ____________

---

## 5. Key Testing Tasks (3 Realistic, Non-Leading Scenarios)

Participants start at the **Welcome** screen (`/welcome`) and complete Account Creation before Task 1 (or as the first step of Task 1).

### Task 1: Find & Request a Rarely Used Item (Discovering the Rule)
- **Scenario given to participant:**  
  *"You're packing for a trip tomorrow and want to weigh your suitcase so you don't get charged at the airport, but you don't own a luggage scale. Using this site, create a sample account and try to borrow one for today."*
- **What this tests:** Sign-up clarity, browsing/searching, discovering and understanding the **"list before you borrow"** rule without facilitator explanation, listing one of their own items, and submitting a borrow request.
- **Success Criteria:**
  1. Creates a sample `@algomau.ca` account.
  2. Locates a suitable item (e.g., *Digital luggage scale* or *Cordless drill* if browsing) and recognizes they must list an item first.
  3. Lists one sample item and submits a borrow request.
- **Target Time Benchmark:** ≤ 4 minutes.

### Task 2: Pick Up and Return a Borrowed Item
- **Scenario given to participant:**  
  *"Imagine the owner approved your request and you've met on campus to pick up the item, used it, and returned it. Update the app to reflect picking up the item and returning it."*
- **What this tests:** Understanding loan status progression (`approved → on_loan → return_pending → completed`), completing the condition check at pickup and return, and noticing live status updates.
- **Success Criteria:**
  1. Confirms pickup with a condition rating.
  2. Marks the item as returned with a condition rating.
  3. Reaches the completed state (after sample owner confirms).
- **Target Time Benchmark:** ≤ 2.5 minutes.

### Task 3: Respond to an Incoming Request & Check Your Impact
- **Scenario given to participant:**  
  *"Someone else on campus has now asked to borrow the item you listed earlier. Review their request, decide how to respond, finish the handback process, and then check how your sharing fits into the community."*
- **What this tests:** Finding **Activity → Lending** (using the tab badge), reviewing the borrower's sharing history before approving, confirming the item is back, and—for `chain_on` participants—finding and interpreting the **Forward** chain view.
- **Success Criteria:**
  1. Opens the incoming request in **Activity → Lending** and approves it.
  2. Confirms *"I have it back"* once the sample borrower marks it returned.
  3. (`chain_on` group): Opens **Forward** and locates their contribution chain. (`chain_off` group): Checks **Profile** / **Activity** to see their sharing counts.
- **Target Time Benchmark:** ≤ 3 minutes.

---

## 6. Post-Test Survey & Exit Interview

### 6.1 System Usability Scale (SUS — Brooke, 1996)
Participants rate each of the 10 standard SUS statements from **1 (Strongly disagree)** to **5 (Strongly agree)**:
1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

*(Standard SUS scoring: odd items `score - 1`, even items `5 - score`, sum × 2.5 = 0–100.)*

### 6.2 Short Exit Interview (3–5 minutes)
1. **Model comprehension (P1 Question 1):** *In your own words, how does "Borrow It Forward" work—who do you owe when you borrow something?*
2. **Rule fairness (P1 Question 2):** *How did you feel about having to list an item of your own before you could request one? What felt fair or frustrating about it?*
3. **Chain impact (P1 Question 3 — open-ended):**
   - *(`chain_on`)*: *How did seeing the Forward chain affect your feelings about sharing items on campus?*
   - *(`chain_off`)*: *How might seeing who else your item helped onward affect your willingness to share, if at all?*
4. **Trust & safety:** *What information did you look at before approving someone's request, and what felt missing or uncertain?*
5. **Adoption & friction (negatively framed to reduce agreement bias):** *What would stop you from actually using a platform like this on campus—or what felt annoying or untrustworthy enough that you wouldn't bother?*

---

## 7. Data Collection & Metric Framework

Each session is logged in `Data_Collection_Sheet.csv` using the following structured metrics:

| Metric Category | Metric | Definition / How Captured |
| --- | --- | --- |
| **Quantitative** | **Task Completion Rate** | `Pass` (completed independently), `Assist` (needed facilitator hint), `Fail` (abandoned/unable). |
| **Quantitative** | **Time-on-Task (sec)** | Stopwatch from end of scenario prompt to final confirmation screen. |
| **Quantitative** | **Error Count** | Counted only when a participant either (a) triggers a system/validation error, or (b) takes a wrong/dead-end path **and** verbalizes a mismatch in think-aloud (e.g., *"Wait, I thought that would request it"*). Intentional first-turn exploration (e.g., browsing categories out of curiosity while saying *"Let me see what's here"*) is **not** counted as an error. |
| **Quantitative** | **Help Requests** | Number of times participant asks facilitator what to do. |
| **Quantitative** | **SUS Score (0–100)** | Calculated per participant and averaged across all 10+ sessions. |
| **Qualitative** | **Think-Aloud Quotes** | Verbatim pain points, expectations, and moments of confusion/delight. |
| **Qualitative** | **P1 Comparison Notes** | Model comprehension accuracy + willingness-to-share rating (1–5) across `chain_on` vs `chain_off`. |

---

## 8. Dry-Run Walkthrough Video Plan

- **Format:** Single, unedited screen + voice recording (**maximum 3 minutes**).
- **Script:** Follows `docs/DEMO_GUIDE.md` (Demo A: one-person participant path), demonstrating:
  1. Creating a sample `@algomau.ca` account on `/welcome`.
  2. Searching for an item, discovering the *"list one item of your own first"* rule, and listing a sample item (Task 1).
  3. Sending a request, receiving automatic sample-owner approval, confirming pickup & return (Task 2).
  4. Answering an incoming request in **Activity → Lending**, confirming return, and viewing the **Forward** chain (Task 3).
