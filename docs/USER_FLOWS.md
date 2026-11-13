# User flows

## Where things are

```
Welcome ── Create account ── How it works ─┐
        └─ Sign in ────────────────────────┤
                                           ▼
┌──────────┬───────────┬───────────┬───────────┬──────────┐
│ Browse   │ Activity  │ My items  │ Forward   │ Profile  │   ← tab bar, always in this order
└────┬─────┴─────┬─────┴─────┬─────┴───────────┴────┬─────┘
     │           │           │                      │
   Item        Request     Item (mine)            How it works
     │         / loan        ├─ Edit              Scan a tag
   Request       │           ├─ Tag and QR        Edit profile (sheet)
   (sheet)     Condition     ├─ Pause             Sign out
               check         └─ Remove
               (sheet)     List an item
Scan a tag ─▶ Item
```

- Five top-level places, each one tab. Forward is hidden for accounts in the no-chain condition.
- Everything else is one or two levels down, with "Back" top left and the main action bottom.
- Short tasks and confirmations open as sheets over the screen they belong to.

## The two vocabularies people need

| Word in the app | Meaning |
| --- | --- |
| Borrowing | Things I asked for or have |
| Lending | Requests for my items, and my items that are out |
| Request | A borrowing from the moment it is asked for until it is finished |
| Your turn | Something is waiting on me |

## Flow 1: Find an available item

1. **Browse** lists every item with its status pill.
2. Narrow by typing, by category chip, or "Only show items available now".
3. No matches → the screen says what was searched and offers "Clear search and filters".
4. Tap a row → **Item**.

## Flow 2: The rule, then request to borrow

```
Item ──(no listing yet)──▶ note "List one item of your own first" + button "List an item to borrow"
  │                                   │
  │                              List an item ──▶ back on the same Item, "You can borrow now."
  ▼
"Request to borrow" ─▶ sheet: pick-up day, return day, optional note, summary ─▶ "Send request"
                                                                                     │
                                                              Request screen: "Request sent to Daniel"
```

- The rule is stated where it bites, in one short paragraph that also says what the person does
  *not* owe. The primary button changes to the thing they can do.
- Days are limited by the owner's maximum and by days already booked; both are shown before
  sending and checked again by the server.
- Other reasons the button is replaced: already requested ("View your request"), three borrows
  already open, owner has paused the item.

## Flow 3: Check the status

- The **Request** screen always shows a banner: where things stand and what happens next
  ("Request sent to Daniel. Daniel will approve or decline. You'll see the answer here.").
- A five-step progress list shows done / next / not yet, with times.
- The screen refreshes itself. When the other person acts, the banner changes and is re-announced.
- Elsewhere in the app, a message appears ("Daniel approved your request · View") and the
  **Activity** tab shows a count.
- **Activity → Borrowing** groups requests as *Your turn*, *In progress*, *Finished*.

## Flow 4: Pick up

1. Approved → banner "Daniel said yes. Meet Daniel at Library entrance, then confirm you have
   the item." Button: **I've picked it up**.
2. Sheet **Confirm pick-up**: how does it look (Looks good / Some wear / There's a problem), note,
   optional photo.
3. Confirm → "You have the Cordless drill. Return it to Daniel by tomorrow, then mark it returned."

## Flow 5: Return

1. Button: **I've returned it** → the same condition check → "You marked it returned. Daniel will
   confirm they have it back."
2. Owner confirms → "Returned and complete."
3. Late: the pill and banner say "Overdue" on both sides and it counts as "your turn" for the
   borrower.

## Flow 6: Lend (answer a request)

```
Message / Activity badge ─▶ Activity → Lending → "Needs your reply" ─▶ Request
   About Aisha: shares 2 items · borrowed once, returned every time · has lent once
   Note from Aisha · requested days · pick-up spot
   [ Decline ]  [ Approve ]
        │            └─▶ "You approved Aisha's request" … Aisha picks up … Aisha returns
        │                 ─▶ "Aisha says your Bike pump is back" ─▶ [ I have it back ] ─▶ condition check ─▶ done
        └─▶ sheet: optional message ─▶ "Decline request"
```

Approving one request automatically declines other requests for overlapping days and tells those
people why.

## Flow 7: See the favour move forward

**Forward** shows two counts, then each time one of my items helped someone, followed by what that
person's own items then did for others ("Your Bike pump helped Aisha → then Aisha passed it on →
Aisha's Carry-on suitcase helped Maya"), and what was passed to me. A closing note restates the
model: you don't repay the lender; you keep the chain going.

P1's "Pass it forward" is this: the favour passes on, the item goes home. There is no action that
hands an item to a third person or changes its owner.

## Flow 8: Manage my items

List an item (name, category, description, photo, pick-up spot, how long) · edit · pause (hides it
from new requests; waiting requests are declined with a reason) · remove (asks first; blocked
while the item is promised or out) · print its tag.

## Flow 9: Tags

Owner: **Item → Item tag and QR code → Print tag**. Anyone signed in: **Scan tag** on Browse,
point the camera or type the 8-character code → that item's page. An unknown code says so and
keeps what was typed.

## Rules that prevent errors

| Situation | What happens |
| --- | --- |
| Requesting my own item | No request button; the screen shows owner controls instead |
| Requesting before listing | Explained, with a button to list |
| Second request for the same item | "View your request" instead of a second request; a double tap creates one |
| Days already booked | Shown on the item and in the sheet; refused with "Try different dates" |
| More days than the owner allows | The date picker stops at the limit; refused if bypassed |
| Two requests for the same days | Owner approves one; the other is declined with the reason |
| Acting on a stale screen | "This request is already cancelled. We've refreshed it for you." |
| Removing an item that is out | "This item is promised or out on loan. You can remove it once it's back." |
| Withdrawing my only listing while borrowing | Refused, with the reason |
| Destructive actions (remove, cancel, decline, reset) | A sheet asks first, naming what will happen |
| Lost connection | "Can't reach Borrow It Forward. Check your connection and try again." Nothing is half-saved |
| Interrupted while listing an item | The half-written form is still there on return |
