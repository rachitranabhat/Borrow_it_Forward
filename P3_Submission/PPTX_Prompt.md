# Prompt to Generate an Editable `.pptx` for P3 Final Presentation

Copy and paste the prompt below into PowerPoint Copilot, Gamma, Canva, or any `.pptx` generator, and attach your `Data_Collection_Sheet.csv` results so Slide 4 is populated automatically:

---

Create a clean, readable **5-slide widescreen (16:9) presentation** for a 5-minute university HCI pitch (**COSC 2596: Interaction Design and Testing, Group 09, Algoma University Brampton**). Use minimal text (bullet points, visual callouts, and charts—no dense paragraphs) and follow this exact 5-slide rubric:

**Project:** *Borrow It Forward: Designing a Pay-It-Forward System for Sharing Rarely Used Items*  
**Team:** Ankit Kharel, Rachit Ranabhat, Raish Mulmi, Tarang Rana, Vidhi Vidhi

### Slide 1: Introduction and Initial Sketch
- **Problem:** Brampton campus students often buy rarely used items (drills, luggage scales, moving dollies, board games) for one-time use, creating cost, clutter, and waste while neighbors already own them.
- **Concept:** *"Return the item, forward the favour."* Users must **list at least one item before they can borrow**, and never owe the specific person who lent to them.
- **Visual:** Include a 3-panel initial wireframe/sketch showing: (1) Browse & "List 1 item first" rule → (2) Request, approve, pickup/return condition checks → (3) Forward impact chain.

### Slide 2: Prototype
- **What we built:** A working, mobile-first + desktop-responsive web app (React + Express + SQLite) with `@algomau.ca` accounts, server-enforced list-before-you-borrow rule, condition checks, and a `Forward` pay-it-forward chain view.
- **Key changes since P1:** Added a desktop sidebar + 2-column grid alongside the 48 px mobile layout, plus an automatic 7-member sample community and `/facilitator` reset/A-B toggle so one participant can complete all tasks independently.
- **Visual:** Place 3 side-by-side prototype screenshots (Browse, List-Before-Borrow Rule, Forward Chain).

### Slide 3: User Study Design
- **Participants:** 10+ Algoma University Brampton students (scoped to students only to reduce demographic noise; screener: needed/owned a short-term item within the current/previous term ~4 months).
- **Design:** 20–30 min in-person think-aloud sessions, alternating `chain_on` vs. `chain_off` via `/facilitator`.
- **3 Non-Leading Tasks:** (1) Discover rule & request a luggage scale; (2) Confirm pickup & return with condition checks; (3) Approve an incoming request in Activity → Lending, confirm return, and check impact.
- **Measures:** Independent vs. assisted completion, time-on-task, errors (system errors or verbalized wrong paths, excluding 1st-turn exploration), help requests, SUS (0–100), and open-ended/negatively-framed exit interview.

### Slide 4: Findings (Fill from attached User Testing Data)
- Summarize **Task 1–3 completion counts & percentages** (e.g., *"X of 10 completed independently"*), mean/median times, errors, and **mean SUS score**.
- Compare `chain_on` vs. `chain_off` on willingness to share and comprehension.
- Highlight top 2–3 qualitative observations with anonymized participant quotes (`P01`, `P02`...) and **concrete design recommendations** tied to evidence.

### Slide 5: Limitations and Regrets
- **Limitations:** Sample members reply in ~6–12 seconds (unrealistic speed), fictional items/no real damage risk, optional condition photos, no category value-mismatch limits or real email verification.
- **What we'd do differently:** Pilot earlier to catch simulator edge cases (non-sample luggage scale & post-decline requests), narrow screener scope & de-bias interview prompts earlier, test on physical iOS/Android devices sooner.
- **Next steps:** Implement top usability fixes from Slide 4, add `@algomau.ca` verification & required condition photos, and run a 2-week live campus pilot.
