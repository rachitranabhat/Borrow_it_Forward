# Demo guide

## Before you start

```bash
cd Borrow_it_Forward
npm install          # first time only
npm run demo
```

Note from the console:

- the address (`http://localhost:3000`, and the Wi-Fi address for phones),
- the **facilitator PIN** (new each start unless `FACILITATOR_PIN` is set in `.env`),
- the demo accounts: `priya@algomau.ca` and `sam@algomau.ca`, password `borrow-demo-2026`.

For the cleanest look, open the app on a phone, or in a desktop browser's phone view (in Edge or
Chrome: F12, then the device icon).

To return to the starting state at any time: open `/facilitator`, enter the PIN, **Reset to sample
data**.

## Demo A: one person, about three minutes

This is the path a test participant takes. Sample members reply by themselves after about 6
seconds.

| Step | Do | Point out |
| --- | --- | --- |
| 1 | Open the app → **Create an account**. First name, an address ending `@algomau.ca`, 8+ character password, an area. | Only a first name and general area are ever shown to others. |
| 2 | Read **How it works** → **Start browsing**. | The model in four lines: list first, never repay the lender. |
| 3 | In **Browse**, type `drill`, or tap **Tools**. Open **Cordless drill**. | Status on every row. The note "List one item of your own first" and the button that replaces "Request". |
| 4 | **List an item to borrow** → name, category, pick-up spot → **List item**. | You land back on the drill, now with **Request to borrow**. |
| 5 | **Request to borrow** → keep today → **Send request**. | The summary before sending. Then "Request sent to Daniel" and the progress steps. |
| 6 | Wait a few seconds. | The banner changes to "Daniel said yes" without a refresh. |
| 7 | **I've picked it up** → choose a condition → **Confirm pick-up**. | The condition check; a photo is optional. |
| 8 | **I've returned it** → **Mark as returned**. Wait. | "Returned and complete": Daniel confirmed. |
| 9 | Open **Activity → Lending**. | A badge on the tab: a sample member wants your item. |
| 10 | Open the request. | "About …": what an owner sees before deciding. **Approve**. |
| 11 | Wait about 20 seconds on that screen. | Picked up, then "says your … is back". **I have it back** → confirm. |
| 12 | Open **Forward**. | "Your … helped (a sample member) → then they passed it on → …" and "Daniel's Cordless drill helped you". |

## Demo B: two people, about three minutes

Shows real cross-user behaviour. Use two phones, or one normal and one private browser window.
Optional: on the facilitator page, turn off "Sample members reply automatically" so nothing else
happens meanwhile.

| Step | Sam (window 1) | Priya (window 2) |
| --- | --- | --- |
| 1 | Sign in as `sam@algomau.ca`. | Sign in as `priya@algomau.ca`. |
| 2 | Open **Digital luggage scale**: Sam has no listing, so he is asked to list first. **My items → List an item**, list anything. | Open **Forward**: the chain from the proposal (scale → Maya → tent → James → Sofia). |
| 3 | Back to the luggage scale → **Request to borrow** → **Send request**. | A message appears: "Sam would like to borrow your Digital luggage scale". Tap **View**. |
| 4 | Stay on the request screen. | Review "About Sam" → **Approve**. |
| 5 | The screen changes to "Priya said yes". **I've picked it up** → confirm. | Screen shows "Sam has your Digital luggage scale". |
| 6 | **I've returned it** → confirm. | "Sam says your Digital luggage scale is back" → **I have it back** → confirm. |
| 7 | Request screen: "Returned and complete". | **Forward** now includes Sam. |

Things worth trying to show the rules hold:

- As Sam, paste the address of Priya's item with `/edit` on the end: "Only the owner can edit this item."
- Send a second request for the same item: the button has become "View your request".
- As Priya, try to remove the scale while Sam has it: refused, with the reason.

## Tags

Open one of your items → **Item tag and QR code**. Note the code under the QR. On another account:
**Browse → Scan tag**, type the code → that item opens. The camera view only works at
`http://localhost` or over HTTPS; on a phone over Wi-Fi, use the typed code.

## Running a test session

1. Before each participant: `/facilitator` → **Reset to sample data**.
2. Set the study condition: **Always**, **Never**, or **Alternate** (every second new account gets
   the Forward view, for P1's comparison). A single account can also be switched in the list.
3. Leave "Sample members reply automatically" on.
4. Hand over the device at the Welcome screen. The participant creates their own account with a
   made-up `@algomau.ca` address; no real details are needed.
5. Tasks from P1 that the prototype supports without help: find and request an item; work out what
   must be done before borrowing; list an item; respond to a borrowing request; complete a return.
6. Timing to expect: a sample owner answers about 6 s after a request; a sample member asks for
   the participant's first listing about 12 s after it is listed; after approval they pick up in
   about 6 s and return about 12 s later. Change `SIMULATOR_REPLY_SECONDS` in `.env` to slow this.

Keep the facilitator page off the participant's device, or close it before handing over: it stays
unlocked until the page is closed or reloaded.

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| "Can't reach Borrow It Forward" | The server stopped. Run `npm start` again; data is kept. |
| Signed out after a reset | Expected: reset removes every account. Sign up or sign in again. |
| Phone can't open the address | Same Wi-Fi? Some campus and guest networks block device-to-device traffic; use a phone hotspot. Windows may ask to allow Node through the firewall on first start. |
| Camera view says unavailable | Expected over plain HTTP on Wi-Fi. Type the code. |
| "Too many attempts" at sign-in | 10 tries a minute per network address. Wait a minute. |
| Port 3000 is in use | Set `PORT=3001` in `.env`. |
