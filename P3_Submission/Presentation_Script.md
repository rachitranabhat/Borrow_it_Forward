# Borrow It Forward: Final Presentation Script

**Hard limit: 5:00.** This script runs **4:50**, leaving 10 seconds of buffer.
Two roles: the **Presenter** speaks the whole time; the **Demonstrator** only drives the laptop during the demo.

| Clock | Part | Slide | Words |
|---|---|---|---|
| 0:00–0:35 | Problem and idea | 1 | ~80 |
| 0:35–1:05 | Prototype | 2 | ~70 |
| 1:05–2:20 | **Live demo** (Demonstrator drives, Presenter narrates) | app | ~100 |
| 2:20–2:50 | How we tested | 3 | ~70 |
| 2:50–4:05 | Findings | 4 | ~160 |
| 4:05–4:40 | Limitations and next steps | 5 | ~75 |
| 4:40–4:50 | Close | 5 | ~10 |

Word counts assume about 140 words a minute, a comfortable presenting pace.

*Italics are actions, not words.* Lines marked **[cut if late]** can be dropped to save about 5 seconds each.

---

## Slide 1: Problem and idea · 0:00–0:35

Hi, we're Group 09, and this is **Borrow It Forward**.

*Point at the photo.* Students on our Brampton campus buy a drill, a luggage scale or a dolly for one job, then store it for years, while someone nearby already owns the same thing.

Our idea: **return the item, forward the favour.** To borrow, you first list one item of your own. You never owe the person who lent to you; you just keep sharing.

*Point at 1, 2, 3.* Browse, borrow with condition checks, and see who your item helped.

## Slide 2: Prototype · 0:35–1:05

We built a working web app for phones and laptops.

*Point at the three screenshots.* The rule at the top of Browse, the item page that explains it, and the Forward chain showing how one shared item travels.

Three decisions matter most: the rule is **enforced by the server**, every pick-up and return has a **condition check**, and it's **campus-only**. Since P1 we added a desktop layout and sample members who reply automatically.

Let's see it live.

## Live demo · 1:05–2:20 (75 s)

*Demonstrator switches to Window 1. Presenter keeps talking; pauses are fine.*

| Time | Demonstrator does | Presenter says |
|---|---|---|
| 1:05 | Browse is on screen. Point at the banner. | "This is a brand-new student. The rule is the first thing they see." |
| 1:12 | Click search, type `scale luggage`. | "Students search in their own words. Even backwards, it finds the item." |
| 1:22 | Click **Compact luggage scale**. Scroll to the yellow box. | "Here's the rule and why it exists. There's no request button yet." |
| 1:32 | Click **List an item to borrow**. Type `Bike pump`. Category **Other**. Pick-up spot **Main lobby**. Click **2 days**. Click **List item**. | "Listing takes about fifteen seconds, and it brings you straight back to the scale." |
| 1:52 | Click **Request to borrow**, then **Send request**. | "Now they can ask. The owner is a sample member, so they reply in a few seconds." |
| 2:00 | Wait for **"Liam said yes"**. | "And it's approved. Pick-up and return each get a quick condition check." |
| 2:08 | Switch to Window 2 (Forward tab). | "And this is the payoff: your scale helped Maya, Maya's tent helped James." |
| 2:18 | Switch back to the slides. | "Back to the slides." |

**If anything goes wrong:** the Presenter says *"Here's what that looks like"* and moves straight to Slide 3. Don't troubleshoot.

## Slide 3: How we tested · 2:20–2:50

We tested with **ten Algoma Brampton students** who had needed or owned a short-term item in the last four months, in 20 to 30 minute think-aloud sessions.

*Point at the middle box.* Three tasks, with no instructions on how: find the rule and request a luggage scale; pick it up and return it; and approve someone else's request.

*Point at the right box.* We measured whether they finished alone, a SUS usability score, and an open interview, with the Forward chain on for some and off for others.

## Slide 4: Findings · 2:50–4:05

*Point at the three numbers.* Usability was strong. The average SUS score was **91.5**, and all ten scored above 68, the usual average. **Seven of ten** found the rule fair, and **nine of ten** said they would list an item.

*Point at the first row.* But two worries came up again and again. **Three of ten** said the rule can be gamed. In P05's words: "list a pencil and borrow a cordless drill."

*Point at the left screenshot.* So we changed the app. Before approving, the owner now sees exactly what the borrower shares and what else they're borrowing.

*Point at the second row.* **Five of ten** feared damage or theft. P08 asked, "what if someone breaks my item." That's our next step: borrower ratings and required condition photos.

*Point at the right screenshot.* One participant found the return check repeated the pick-up questions, so returning an unchanged item is now one tap.

*Point at the grey line.* Watching six sessions, people missed the Back button, met the rule late, and searched with different words. We fixed all three, and you just saw two of them in the demo. **[cut if late]**

## Slide 5: Limitations and next steps · 4:05–4:40

We want to be honest about the limits. We tested **ten students on one campus**. Sample members reply in seconds, which real people won't. The items were fictional, and photos were optional.

If we started again, we'd pilot earlier, remove bias from our interview questions sooner, and test on real phones from day one. **[cut if late]**

We've already built **seven fixes from testing**. Next come ratings and required photos, then a **two-week live pilot** on campus.

## Close · 4:40–4:50

Thank you. We're happy to take questions.

---

## Demo setup (Demonstrator, 10 minutes before)

1. In the project folder, run `npm run demo`. Note the facilitator PIN it prints.
2. Open `http://localhost:3000/facilitator`, enter the PIN, click **Reset to sample data**, then **Reset now**. This restores the Compact luggage scale, which approves automatically.
3. **Window 1 (normal browser window):** go to `http://localhost:3000/sign-up` and create a fresh account: any first name, any `@algomau.ca` email, an 8+ character password, any area. Click **Start browsing**. Leave it on **Browse**. Don't list anything.
4. **Window 2 (private window):** sign in as `priya@algomau.ca` (password in `docs/DEMO_GUIDE.md`), open the **Forward** tab, and leave it there.
5. Zoom both windows to about 125%. Close other tabs and turn off notifications.
6. Do one full timed run-through, then **reset again** (step 2) and redo steps 3–4, because a run-through uses up the scale.

## Q&A prep (Presenter answers; Demonstrator can jump in on app questions)

| Likely question | Short answer |
|---|---|
| Why list before borrowing? | Keeps the pool from running dry; 7 of 10 found it fair. |
| Couldn't someone list something cheap? | Yes, 3 of 10 said so. Owners now see what the borrower shares and can decline. |
| Is 10 people enough? | Enough to find usability problems, not to prove an effect. That's why chain ON vs. OFF (4.4 vs. 4.2 out of 5, five people each) is a direction, not a result. |
| What was simulated? | The sample members and how fast they reply. The rule, loans and condition checks really work. |
| Why SUS? | A standard 10-question usability score with a known average of 68, so we can compare. |
| What would you build next and why? | Ratings and required photos, because 5 of 10 feared, and 6 of 10 asked for borrower history or ratings damage or theft. |
| What changed because of testing? | Seven fixes: owner sees what you share, one-tap return, rule on Browse, clearer Back, looser search, rule explained, show password on sign-in. |
