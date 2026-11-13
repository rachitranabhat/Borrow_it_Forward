# Research notes

Desk research done before choosing the architecture and design, using web search on 12 Nov 2026.

**How to read this.** Only sources that were actually found or were already cited in P1 are listed.
Web search returned summaries and, in several cases, only secondary sources; where a primary
source was not opened directly, that is stated. Nothing here is a finding from our own users: no
interviews, surveys or tests were run for this document. Check any source against the original
before citing it in the P2 or P3 report.

## 1. Existing borrowing and sharing services

| Service | How it works (as described in the sources found) | Takeaway for this design |
| --- | --- | --- |
| **Library of Things** (UK) | Browse → reserve online → collect from a self-service kiosk or locker → return to the same place. Membership with a payment card; fees per loan. | The browse → reserve → collect → return sequence is an established pattern; the progress steps follow it. A staffed/locker model needs a physical space, the gap P1 identified. |
| **myTurn** (lending-library software) | Patrons browse inventory and reserve; libraries get reservations, reminders and checkout. One library user reported being able to reserve an item for dates when it was not available. | Availability and booked dates must be visible *and* enforced at request time. Here booked days are shown on the item and in the request sheet, and refused by the server and by a database trigger. |
| **Peerby** | Request-first: a borrower posts what they need and nearby neighbours are notified and can respond; lending can be free or paid. (Sources are mostly 2015–2017 press coverage; current features may differ.) | A different model (ask the crowd) from listing-first. P1's rule needs a visible pool of listings, so Browse is the home screen. Notifying the owner promptly matters: owners see a message and a badge. |
| Public-library apps (Libby, SimplyE and others) | App-store reviews and student design critiques mention cluttered discovery pages, buttons that look alike but do different things, unreliable search, and a learning curve. | Loose proxy only (books, not peer lending). Supports a plain list, one primary action per screen, and distinct labels. |

Sources:
[Library of Things – how borrowing works](https://libraryofthings.co.uk/how-borrowing-works) ·
[Library of Things – terms of borrowing](https://libraryofthings.co.uk/terms-of-borrowing) ·
[myTurn](https://myturn.com/home/) ·
[myTurn support – managing reservations](https://support.myturn.com/hc/en-us/articles/205664728-Managing-Reservations-and-Building-Orders) ·
[Jackson County Library – Library of Things and myTurn](https://jcls.org/2022/08/17/library-of-things-and-myturn/) ·
[TechCrunch on Peerby](https://techcrunch.com/?p=885310) ·
[Peerby – about](https://eco.peerby.com/us/about) ·
[Pratt IXD critique of SimplyE](https://ixd.prattsi.org/2016/09/design-critique-nypls-simplye-app/) ·
[Pratt IXD critique of Libby](https://ixd.prattsi.org/2025/02/design-critique-libby-ios-app-2)

**Limitation:** no app-store review analysis of Peerby, Olio or similar peer-lending apps was
found, so "common usability complaints" for direct competitors remains an open question.

## 2. Academic work

Already cited in P1 (not re-read for this document):

- Lamberton & Rose (2012), *Journal of Marketing* 76(4): willingness to share depends on perceived
  costs and the risk an item is unavailable → availability on every row; effort kept low.
- Hamari, Sjöklint & Ukkonen (2016), *JASIST* 67(9): positive attitudes do not always become
  participation → the first listing is made as short as possible and rewarded immediately.
- Gray, Ward & Norton (2014), *JEP: General* 143(1): generosity is passed on less readily than
  greed → the Forward chain makes passing-on visible rather than assuming it sustains itself.
- Brooke (1996), SUS → planned for P2/P3 measurement.

Found during this search (abstract-level only; read the papers before citing):

- An interview study with 23 librarians who run "library of things" collections, presented at CHI
  2023 (DOI [10.1145/3544548.3581094](https://doi.org/10.1145/3544548.3581094)), describing
  breakdowns and manual work across the borrowing cycle. Operator-side, but it points at the same
  moments this design formalises: hand-over, condition, return.
- A design case study on algorithm-based reputation for peer-to-peer car sharing, attributed in the
  search summary to Neifer and colleagues (CSCW). The search returned
  [this Springer article](https://link.springer.com/article/10.1007/s10606-022-09461-4) alongside
  it; confirm that link is the same paper before citing. The search summary reports that lack of trust in the other party is a frequent reason for rejecting
  P2P sharing and that scores can support trust. → A borrower summary is shown before approval;
  it uses plain counts rather than a computed score, since P1 rejected points.
- A systematic review of trust in the sharing economy (45 articles) reporting that trust extends
  beyond reputation to trust in the platform and the interaction itself
  ([summary](https://publinova.nl/en/product/antecedents-of-trust-in-the-sharing-economy)). →
  Campus-only accounts, public pick-up spots and condition records are platform-level trust cues.
- A master's thesis (UCLouvain) on user-side barriers to libraries of things, with themes
  including discovery and awareness gaps
  ([PDF](https://thesis.dial.uclouvain.be/bitstreams/e6b9cd56-10bf-43bb-b373-2fe0515f4e13/download)).
  Contents page only was seen.
- Shareable, *The State of Libraries of Things 2024*
  ([article](https://www.shareable.net/new-report-the-state-of-libraries-of-things-2024/)).

## 3. Platform and accessibility guidance

| Guidance | Used for |
| --- | --- |
| WCAG 2.2 SC 2.5.8 Target Size (Minimum): 24×24 CSS px, AA; SC 2.5.5 (AAA): 44×44 ([W3C – What's new in WCAG 2.2](https://w3.org/WAI/standards-guidelines/wcag/new-in-22/), [Deque](https://dequeuniversity.com/resources/wcag-2.2)) | Minimum target sizes |
| Apple Human Interface Guidelines: 44 pt targets; Material Design: 48 dp. *Confirmed only via a secondary source in this search ([specification.website](https://specification.website/spec/accessibility/touch-target-size/)); verify against Apple's and Google's own pages before citing.* | Controls are 44–48 px |
| WCAG 2.2 contrast (1.4.3 text 4.5:1; 1.4.11 non-text 3:1) | Colour tokens, tested |

## 4. Technical sources

| Topic | Source | Decision |
| --- | --- | --- |
| Password hashing | [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): Argon2id preferred; scrypt with N=2^17, r=8, p=1 as a minimum where Argon2id is unavailable | scrypt from Node's standard library at those parameters (no extra native dependency) |
| Sessions | [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [MDN – session management](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Session_management) | `HttpOnly`, `SameSite` cookie; new id at sign-in |
| Camera access | [MDN – getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia): secure contexts only (HTTPS or localhost) | Typed code is the baseline; the camera is an enhancement |
| QR decoding | [caniuse – BarcodeDetector](https://caniuse.com/mdn-api_barcodedetector): not enabled by default in Safari | Use a JavaScript decoder (`jsQR`) instead of the native API |
| Database driver | [Node.js `node:sqlite` documentation](https://nodejs.org/dist/latest/docs/api/sqlite.html): release-candidate stability | Used, wrapped in one file so it can be swapped |

## 5. What the research changed

1. Availability and booked days are shown before a request and enforced at three levels.
2. The request screen follows the reserve → collect → return sequence people know from libraries.
3. Owners get a plain-count summary of the borrower before deciding.
4. The typed tag code is the primary path and the camera the optional one.
5. Discovery is a simple searchable list, not a feed.
