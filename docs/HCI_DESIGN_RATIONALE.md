# HCI design rationale

How the course material shaped the interface. Lecture references are to the files in
`Course Materials/`; slide numbers are the PDF page numbers.

A note on scope: Nielsen's heuristics, Fitts's Law and the Hick–Hyman Law were named in the brief
for this build but do **not** appear in Lectures 1–8. Where they are used below they are marked
"outside the lectures" so the report does not attribute them to the course.

## 1. Start from the user problem, not from features

*Lec 3 (design thinking, slides 8–13); Lec 5 slide 5 ("Instead of 'The app will have XYZ' use 'The
person needs ABC'"), slide 24 ("Requirements as features" is a mistake).*

The scope is exactly P1's: list, find and request, approve or decline, pick up and return with a
condition check, see how a contribution helped. Features that were suggested but do not serve
P1's user problem were left out or reduced (ownership transfer, chat; QR is a small extra). Each
screen exists because a task in P1's test plan needs it.

## 2. Build the right mental model of "pay it forward"

*Lec 4 slides 4–8 (mental models; design model vs. user's model); Lec 2 P2 slide 8 ("Real-world
mapping: mirror familiar concepts, natural language").*

P1's first research question is whether people understand that they contribute to a community
rather than repay a person. The likely wrong model is "trade" or "I owe Daniel". The design pushes
the intended model at four moments instead of in a manual:

- **Welcome** and **How it works**: "You don't repay the lender. You lend to whoever needs your
  item next."
- **At the rule**: "List one item and you can borrow from anyone. You won't owe Daniel anything in
  return."
- **Forward**: your item helped Maya → Maya's item helped James, and separately "Daniel's drill
  helped you". Giving and receiving are shown as different threads, never as a balance.
- **No numbers that look like a score.** P1 rejected points and credits; the app shows counts of
  people helped, not a balance owed.

Words follow everyday speech: Borrowing, Lending, "I've picked it up", "I have it back".

## 3. Make the invisible visible (external cognition)

*Lec 4 slides 10–11 (external representations reduce memory load; cognitive tracing).*

- The **Forward** chain externalises something a person could never track: what happened after
  their item came back.
- The **progress steps** on a request show the whole journey and the current position.
- **Condition checks** are a shared written record, so neither person has to remember or argue
  about what state the item was in.

## 4. Reduce memory load: recognise, don't recall

*Lec 3 slide 25 (Shneiderman's rule 8, "Reduce short-term memory load"); Lec 2 P1 slide 38 ("we
have lousy memories").*

- Every request screen states what happens next and who does it. Nobody has to remember the
  process.
- The pick-up spot and days are repeated wherever they matter (item, request sheet summary,
  request screen).
- Activity is grouped by what the person can do (*Your turn*, *In progress*, *Finished*).
- Search and filters stay in the address bar, so Back returns to the same results.
- Choices are picked from lists (category, spot, area, days), not typed.

## 5. Feedback and visible system status

*Lec 8 slide 3 ("User feedback: immediate execution with visible state change, correction message,
confirmation message, in-progress indicator"); Lec 3 slide 25 (rules 3 and 4: informative
feedback, dialogs that yield closure); Lec 5 slide 3 (interaction as a loop: action → system
response → interpretation).*

- **In progress:** a tapped button shows a spinner and changes its label ("Sending").
- **Confirmation:** a short message plus the screen itself in its new state.
- **Correction:** errors appear beside the field they concern, in plain words, with the input kept.
- **Closure:** each flow ends on a clear finished state ("Returned and complete").
- **Availability** is on every item row; P1 cites Lamberton and Rose (2012) on the perceived risk
  that an item will not be available.

## 6. Changes must be noticed

*Lec 4 slide 49 ("If no motion is detected, changes may go unnoticed"), slide 50 ("Make
information salient when it needs attending to"); Lec 2 P1 slide 34 (change blindness).*

The other person acts at an unpredictable moment, so a silent change of a label would be missed:

- The status banner pulses once and is re-announced when a request changes.
- A message slides in on whatever screen the person is on, with a "View" link.
- The Activity tab carries a count; "your turn" pills are the only filled ones in a list.
- Motion is used only for this purpose, and is removed when the device asks for reduced motion.

## 7. Error prevention, tolerance and reversal

*Lec 3 slide 25 (rules 5 and 6: error prevention, easy reversal); Lec 2 P2 slide 5 ("Error
tolerance") and slide 10 ("Proactive safeguards… account for server latency"); Lec 6 slide 38
("the alternative paths": no match, invalid time, booking conflict, confirmation); Lec 2 P1 slide
38 ("errors in design").*

Lecture 6's table of alternative paths maps directly onto this app:

| Lec 6 state | Here |
| --- | --- |
| No match → adjust filters without losing input | "Nothing matches" names the search; one tap clears it |
| Invalid time → field-level explanation | "The owner lends this for up to 2 days." beside the date |
| Booking conflict → keep choices, offer alternatives | "Someone else has this item on those days. Try different dates." Inputs kept |
| Confirmation → recognise success, avoid duplicates | Request screen plus message; a double tap creates one request |

Also: impossible actions are not offered (no request button on your own item); destructive ones
ask first and say what will happen; a request can be cancelled until pick-up; slow or repeated
taps are harmless because the server accepts each step once. `USER_FLOWS.md` lists every case.

## 8. Consistency

*Lec 8 slide 2 ("Consistency: predictable; labels have a single meaning and do one action"); Lec 3
slide 25 (rule 1).*

- One primary action per screen, always in the bottom bar (*Lec 2 P2 slide 8: "Highlight one
  primary action per screen"*).
- The same condition-check sheet at pick-up, return and "back with owner".
- One status vocabulary and one pill style for items and requests.
- "Back" is always top left; cancel-type actions are always red text, away from the primary button.

## 9. Simplicity and attention

*Lec 8 slide 2 ("Show no more than what is needed"), slide 34 (minimalism: essentials only, empty
space, limited colour scheme used to guide, typography); Lec 4 slides 26 (colour pollution vs.
palette), 51–54 (aesthetic–usability effect, muted colour); Lec 8 slide 12 (rectangles within
rectangles); Lec 2 P2 slide 9 ("Limit options").*

One accent colour, used to mean "act here". Muted background, flat surfaces, a single level of
cards (no card inside a card). Advanced things are a level down (tag, pause, remove), so the first
screen of each area stays short. The aesthetic–usability slide is also a caution for testing: a
pleasant look can mask problems, so P2 should measure task success, not ask whether it looks nice.

## 10. Designing for a phone in a hand

*Lec 8 slide 45 (thumb zones), slide 53 (bottom navigation "re: thumb zone"), slide 54 (tapping
area), slide 62 (mobile context: one hand, interruptions, weak connection → save progress, keep
tasks short and resumable, show loading status), slides 40–41 (responsive design), slide 6
(response times: 1 s to keep flow, feedback needed by 10 s).*

- Navigation and the primary action are at the bottom; the top holds only title and Back.
- Whole rows are tappable; controls are at least 44–48 px.
- A half-written listing survives an interruption; every list shows a loading placeholder; lost
  connection is said plainly with a retry.
- Layout holds from 320 px wide to a laptop, with no sideways scrolling.
- The first load is kept small (the QR code libraries load only when needed), and anything that
  takes a moment shows a spinner straight away. Response times have not been measured on a slow
  connection.

*Outside the lectures:* touch-target sizes follow Apple's HIG (44 pt), Material Design (48 dp) and
WCAG 2.2 SC 2.5.8; larger, closer targets are quicker to hit (Fitts's Law), and five tabs with one
primary action keep choice time low (Hick–Hyman).

## 11. Perception: colour, contrast, reading

*Lec 4 slide 18 (visual acuity increases with contrast), slides 24–26 (colour for searching,
segmentation, categorisation), slide 27 (icons must be unambiguous), slide 28 (word recognition,
F-pattern); Lec 8 slide 33 (colour-blindness: avoid red/green pairs; use good contrast).*

- All text is at least 4.5:1 against its background (most is above 6:1), verified by a test.
- Status never depends on telling red from green: each status has its own icon and words.
- Icons always have a text label beside them.
- Lists put the item name first and bold, where a scanning eye lands.

## 12. Trust, safety and what an owner needs to decide

*Lec 3 slides 19–23 (design for humans: values, context, what matters to the user).*

P1 asks "what information they need before approving a request" and names owner approval and
visible lending history as ways to handle value mismatch. The request screen puts **About the
borrower** above the buttons: how many items they share, how often they have borrowed and
returned, how often they have lent. Profiles show a first name and a general area only; pick-up
spots are public places chosen from a list.

## 13. Accessibility

*Lec 1 P2 slide 30 ("Design for perceivable, operable, understandable, robust use"); Lec 2 P2
slide 9 ("Accessibility: ALT tags, chunked text, contrast ratios"); P1's accessibility
commitments.* (Lecture 9 on accessibility had not been delivered when this was built.)

P1 promises plain language, large tap targets, screen-reader labels, strong contrast and status
never by colour alone. Each is implemented and checked automatically (`DESIGN_SYSTEM.md`,
`TEST_REPORT.md`). Not yet done: a pass with VoiceOver/TalkBack and with disabled users.

## 14. A prototype built to be tested

*Lec 6 slides 24–25 (hi-fi: all links clickable, automatic responses, realistic content), slide 36
("Use only fictional data… mark the interface as a demo"), slide 37 ("Include a reset control…
keep data constant when comparing designs"), slide 42 (common failures: "looks polished but
controls do nothing", "the demo gets mistaken for a finished product"); Lec 7 slide 12 ("each task
has a reachable end state… prepare starting states and reset between sessions"), slide 14 (neutral
moderation), slides 29–33 (A/B testing and its pitfalls).*

- **Every control works.** There are no placeholder buttons.
- **Reachable end states without help:** the sample community answers, so one participant can
  finish borrowing, lending and returning alone, which is P2's first rubric criterion.
- **Fictional data, labelled:** "Course prototype with sample data" on Welcome and Profile; "Sample
  members usually reply within a few seconds" where it matters.
- **Same starting state for everyone:** the facilitator page resets to identical sample data.
- **P1's comparison:** the facilitator can give every second new account the chain view. Lecture 7
  slide 33 applies: with 10 people this is "an early signal, not proof", as P1 already says.

## Open design questions for testing

These are hypotheses, not findings. No participants have used this prototype yet.

1. Does the note at the rule read as fair, or as a barrier? (P1 question 2)
2. Do people describe the model as "contributing" or as "owing"? (P1 question 1)
3. Is "Forward" understood as a tab name before it is opened?
4. Is a two-step return (borrower marks, owner confirms) clear, or does it feel like extra work?
5. Do people notice the status change when a sample owner approves?
6. Does the explainer after sign-up make the "work out what you must do first" task too easy to be
   informative? Consider testing with and without it.
