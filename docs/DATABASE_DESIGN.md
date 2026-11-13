# Database design

SQLite, schema in `server/db/migrations/001_init.sql`, applied by `server/db/migrate.ts` (each
migration file runs once, in a transaction, and is recorded in `schema_migrations`). All tables are
`STRICT` (column types are enforced) and foreign keys are switched on for every connection.

## Entities

```
users ──< items ──< loans >── users (borrower)
  │         │         │
  │         │         └──< condition_checks >── photos
  │         └── photo_id ──> photos
  ├──< sessions
  ├──< notifications >── loans
  └──< photos (uploader)

audit_log   (append-only, no foreign keys so history survives deletions)
settings    (key/value: simulator on/off, study condition)
```

| Table | One row is | Key columns |
| --- | --- | --- |
| `users` | A member | `email` (unique, case-insensitive), `password_hash`, `first_name`, `area`, `show_chain`, `is_sample` |
| `sessions` | A signed-in browser | `token_hash` (SHA-256 of the cookie), `user_id`, `expires_at` |
| `items` | Something a member lends | `owner_id`, `public_code` (unique, opaque), `title`, `category`, `pickup_spot`, `max_days`, `status` |
| `loans` | One borrowing of one item by one person | `item_id`, `borrower_id`, `start_date`, `end_date`, `status`, timestamps for each step |
| `condition_checks` | The condition recorded at one step of a loan | `loan_id`, `stage` (pickup/return/received), `condition`, `note`, `photo_id`; unique per loan and stage |
| `photos` | An uploaded picture | random `id`, `uploader_id`; the file lives in `data/uploads/` |
| `notifications` | Something to tell a member | `user_id`, `title`, `body`, `loan_id`, `read_at` |
| `audit_log` | Who did what, when | `actor_id`, `action`, `entity`, `entity_id`, `detail` |

## Four things kept separate on purpose

| Question | Where the answer lives |
| --- | --- |
| Is the owner offering this item at all? | `items.status`: `listed`, `paused`, `removed` |
| Where is this borrowing in its life? | `loans.status` (state machine below) |
| Is the item available right now? | **Derived** from the two above each time it is asked. Never stored, so it cannot disagree with the loans. |
| Who owns it / who is holding it? | Owner: `items.owner_id`, which never changes (P1: items always go back to their owners). Holder: the borrower of the one loan in `on_loan` or `return_pending`, otherwise the owner. |

## Loan state machine

```
requested ──approve──▶ approved ──pick-up──▶ on_loan ──return──▶ return_pending ──confirm──▶ completed
    │                      │                    └────────── owner confirms directly ─────────▲
    ├─decline─▶ declined   └─cancel─▶ cancelled
    └─cancel──▶ cancelled
```

| Transition | Who | Conditions |
| --- | --- | --- |
| create `requested` | borrower | not own item; item listed; borrower has ≥1 listed item; <3 open borrows; valid days within the item's limit; days not taken; no open loan for the same item |
| → `approved` | owner | still `requested`; days still free. Overlapping requests are declined in the same transaction |
| → `declined` | owner | still `requested` |
| → `cancelled` | borrower (from `requested`/`approved`), owner (from `approved`) | not yet picked up |
| → `on_loan` | borrower | `approved`; nobody else holds the item; condition check recorded |
| → `return_pending` | borrower | `on_loan`; condition check recorded |
| → `completed` | owner | `return_pending` or `on_loan`; condition check recorded |

## Integrity: enforced in the database, not just in code

| Rule | Mechanism |
| --- | --- |
| Valid values only | `CHECK` constraints on every status, category, condition, flag and length |
| No orphans | Foreign keys with `ON DELETE CASCADE` / `SET NULL` |
| One open loan per person per item (double taps, retries) | Partial unique index `loans_one_open_per_borrower` |
| Nobody borrows their own item | Trigger `loans_not_own_item` |
| Only legal status changes | Trigger `loans_valid_transition` |
| No two approved/active loans on overlapping days | Trigger `loans_no_double_booking` |
| One holder at a time | Trigger `loans_one_holder` |
| One condition check per step | `UNIQUE (loan_id, stage)` |
| Return day not before pick-up day | `CHECK (end_date >= start_date)` |

The service layer checks the same rules first so people get a helpful message; the constraints are
the backstop. `tests/api.test.ts` ("the database itself refuses impossible states") writes bad rows
directly and confirms the database rejects them.

## Concurrency

Every state change runs in `BEGIN IMMEDIATE … COMMIT` (`Db.tx`). The driver is synchronous and the
server is a single process, so transactions are serialised. Each transition also uses a
conditional update (`UPDATE loans SET status = ? WHERE id = ? AND status IN (…)`) and checks that
exactly one row changed. That pattern stays correct on a multi-connection database too.

## Indexes

`items(owner_id, status)`, `items(status, category)` for Browse and My items;
`loans(item_id, status)`, `loans(borrower_id, status)` for availability and Activity;
`notifications(user_id, id)`; `sessions(user_id)`; `audit_log(entity, entity_id)`.

## Dates and times

Timestamps are ISO-8601 UTC text. Loan days are local calendar days (`YYYY-MM-DD`), because "bring
it back Friday" is a day, not an instant; they compare correctly as text.

## Sample data

`server/db/seed.ts` creates 7 fictional sample members with 15 items, the two demo accounts with
one item, 7 finished loans (including the chain from the proposal) and 2 loans in progress so
Browse shows "On loan" and "Reserved". Sample members have an unusable password and a
`@sample.invalid` address; they cannot sign in.
