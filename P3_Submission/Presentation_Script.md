# Borrow It Forward: Final Presentation Script

**5 minutes total, including a 70-second live demo, then 5 minutes of questions.**
Speakers are marked **A, B, C…** so any number of people can present. Give each person one or more blocks; one person can do it all.

| Time | Block | Slide | Rubric point it covers |
|---|---|---|---|
| 0:00–0:40 | 1. Problem and idea | Slide 1 | Problem and design journey |
| 0:40–1:20 | 2. Prototype | Slide 2 | Problem and design journey |
| 1:20–2:30 | 3. **Live demo** | (switch to app) | Prototype; delivery |
| 2:30–3:05 | 4. How we tested | Slide 3 | Study and findings |
| 3:05–4:20 | 5. Findings | Slide 4 | Study and findings (worth the most) |
| 4:20–5:00 | 6. Limitations and next steps | Slide 5 | Reflection and recommendations |

Spoken lines are plain text. *Italics are actions, not words to say.*

---

## Block 1: Problem and idea (Slide 1) · Speaker A · ~40 s

Hi, we're Group 09, and this is **Borrow It Forward**.

Students on our Brampton campus keep buying things they use once: a drill to hang a shelf, a luggage scale before a flight, a dolly for moving day. That costs money and creates clutter, while someone nearby already owns the same thing.

Our idea: **return the item, forward the favour.** Before you can borrow, you list one item of your own. You never owe the person who lent to you. The item goes back to its owner, and the sharing moves forward.

*Point at the three boxes.* Our first sketch had three steps: browse, borrow with condition checks, and a Forward view showing who your item helped.

---

## Block 2: Prototype (Slide 2) · Speaker B · ~40 s

We built that into a working web app for phones and laptops.

*Point at the screenshots left to right.* Browse, with the rule shown at the top. The item page, which explains why you list first. And the Forward chain: your luggage scale helped Maya, and Maya's tent helped James.

Three design decisions matter most. The rule is **enforced by the server**, so nobody can skip it. Pick-up and return each have a **condition check**, to build trust between strangers. And it's **campus-only**, showing first names only.

*Point at P1, P2, P3.* It changed in three steps: the sketch in P1, a test plan and fixes for solo testing in P2, and for P3 a desktop layout plus a sample community that replies automatically, so one participant can test every flow alone.

Let me show you.

---

## Block 3: Live demo · Speaker B (or C) · ~70 s

*Switch to the browser. It should already be signed in as a fresh account with nothing listed (see Demo setup below).*

1. **Browse (10 s).** "This is a brand-new student. The banner tells them the rule straight away." *Type* `scale luggage` *in search.* "Even with the words in the wrong order, it finds the item."
2. **Rule (10 s).** *Open* **Compact luggage scale**. "Here's the rule and the reason for it. There's no Request button yet."
3. **List an item (20 s).** *Tap* **List an item to borrow**. *Type* `Bike pump`, *choose a category and pick-up spot, tap* **List item**. "It brings me straight back to the scale."
4. **Request (15 s).** *Tap* **Request to borrow → Send request.** "A sample member owns this, so it approves in a few seconds." *Wait for "said yes".*
5. **Forward (15 s).** *Switch to the second window, signed in as the demo account, on the* **Forward** *tab.* "And this is the payoff: where your sharing went, step by step."

"Back to the slides." *Switch back.*

**If anything breaks:** say "Here's what that looks like" and point at the slide 2 screenshots. Don't troubleshoot live.

---

## Block 4: How we tested (Slide 3) · Speaker C · ~35 s

We tested with **nine Algoma Brampton students** who had needed or owned a short-term item in the last four months. Each session was 20 to 30 minutes, in person, thinking aloud.

They did three tasks without being told how: find the rule and request a luggage scale; pick it up and return it with condition checks; and approve someone's request, then check their impact.

We recorded whether they finished alone or needed help, plus errors and help requests. Afterwards they filled in the SUS usability questionnaire and answered open interview questions. We alternated the Forward chain on and off between sessions.

---

## Block 5: Findings (Slide 4) · Speaker D · ~75 s

*Point at the three numbers.* Usability was strong. The average SUS score was **90.6** out of 100; anything above 68 is above average, and all nine scored above it. **Six of nine** rated the list-first rule fair, and **eight of nine** said they would list an item for someone else.

*Point at the first row.* But two worries came up again and again. **Three of nine** said the rule can be gamed. In P05's words: "list a pencil and borrow a cordless drill."

*Point at the left screenshot.* So we changed the app. Before approving, the owner now sees exactly what the borrower shares and what else they're borrowing. The owner decides if it's a fair swap.

*Point at the second row.* **Five of nine** feared damage or theft. P08 asked, "what if someone breaks my item." That one is bigger, so it's next: borrower ratings and required condition photos.

*Point at the right screenshot.* One participant found the return check repeated the pick-up questions, so returning an unchanged item is now **one tap**.

Watching six sessions, we also saw people miss the Back button, find the rule only on an item page, and search with words that didn't match. We fixed all three; you saw two of them in the demo.

---

## Block 6: Limitations and next steps (Slide 5) · Speaker E · ~40 s

We want to be honest about what limits this.

We tested **nine students on one campus**, so it may not hold for others. Our sample members reply in seconds, much faster than real people. The items were fictional, so nobody risked their own things. And photos were optional, with no email check.

If we started over, we would pilot earlier to catch bugs in the simulator, remove bias from our interview questions sooner, and test on real phones from day one.

So far we've built **seven fixes from testing**. Next come borrower ratings and required photos, then a **two-week live pilot** on campus with real items and real reply times.

Thank you. We're happy to take questions.

---

## Demo setup (do this 10 minutes before presenting)

1. In the project folder, run `npm run demo`. Note the facilitator PIN it prints.
2. Open `http://localhost:3000/facilitator`, enter the PIN, and click **Reset to sample data**. This restores the sample-owned **Compact luggage scale**, which approves automatically.
3. **Window 1 (normal):** create a new account: any first name, any `@algomau.ca` email, a password and an area. Click through to **Browse**. Don't list anything.
4. **Window 2 (private):** sign in as `priya@algomau.ca` (password in `docs/DEMO_GUIDE.md`; the terminal also prints it) and open **Forward**.
5. Zoom both browsers to about 125% so the room can read them.

## Q&A prep

| Likely question | Short answer | Who |
|---|---|---|
| Why make people list before borrowing? | Keeps the pool from running dry; 6 of 9 found it fair. | B |
| Couldn't someone list something cheap? | Yes, 3 of 9 said so. Owners now see what the borrower shares and can decline. | D |
| Is 9 people enough? | Enough to find usability problems, not to prove an effect. That's why we call chain ON vs. OFF a direction (4.5 vs. 4.2), not a result. | C |
| What was simulated? | The sample members and their reply speed. Everything else, including the rule, loans and condition checks, really works. | B |
| Why SUS? | Standard 10-question usability score with a known average (68), so we can compare. | C |
| What would you build next and why? | Ratings and required photos, because 5 of 9 feared damage or theft. | E |
| What changed because of testing? | Seven fixes: owner sees shares, one-tap return, rule on Browse, clearer Back, looser search, rule explained, show-password on sign-in. | D |
