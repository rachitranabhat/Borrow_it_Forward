-- Borrow It Forward: initial schema.
-- Timestamps are ISO-8601 UTC strings; loan dates are local calendar days
-- (YYYY-MM-DD), which compare correctly as text.

CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  first_name    TEXT    NOT NULL CHECK (length(first_name) BETWEEN 1 AND 30),
  area          TEXT    NOT NULL,
  -- Study condition from P1: whether this person sees the pay-it-forward chain.
  show_chain    INTEGER NOT NULL DEFAULT 1 CHECK (show_chain IN (0, 1)),
  -- Sample community members are fictional and are driven by the simulator.
  is_sample     INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  created_at    TEXT    NOT NULL
) STRICT;

CREATE TABLE sessions (
  -- SHA-256 of the cookie value: a leaked database does not leak usable sessions.
  token_hash TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL,
  expires_at TEXT    NOT NULL
) STRICT;
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE photos (
  id          TEXT    PRIMARY KEY,
  uploader_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  size_bytes  INTEGER NOT NULL CHECK (size_bytes > 0),
  created_at  TEXT    NOT NULL
) STRICT;

CREATE TABLE items (
  id          INTEGER PRIMARY KEY,
  -- Opaque code printed on the item's tag / QR. Identifies the item only.
  public_code TEXT    NOT NULL UNIQUE,
  owner_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title       TEXT    NOT NULL CHECK (length(title) BETWEEN 2 AND 60),
  description TEXT    NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  category    TEXT    NOT NULL CHECK (category IN
                ('tools','travel','games','outdoors','moving','kitchen','study','other')),
  pickup_spot TEXT    NOT NULL,
  max_days    INTEGER NOT NULL CHECK (max_days BETWEEN 1 AND 14),
  photo_id    TEXT    REFERENCES photos (id) ON DELETE SET NULL,
  status      TEXT    NOT NULL DEFAULT 'listed' CHECK (status IN ('listed','paused','removed')),
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
) STRICT;
CREATE INDEX items_owner ON items (owner_id, status);
CREATE INDEX items_browse ON items (status, category);

CREATE TABLE loans (
  id             INTEGER PRIMARY KEY,
  item_id        INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  borrower_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  start_date     TEXT    NOT NULL CHECK (start_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  end_date       TEXT    NOT NULL CHECK (end_date   GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  message        TEXT    NOT NULL DEFAULT '' CHECK (length(message) <= 300),
  status         TEXT    NOT NULL DEFAULT 'requested' CHECK (status IN
                   ('requested','approved','declined','cancelled','on_loan','return_pending','completed')),
  decline_reason TEXT    NOT NULL DEFAULT '',
  cancelled_by   TEXT    CHECK (cancelled_by IN ('borrower','lender')),
  requested_at   TEXT    NOT NULL,
  decided_at     TEXT,
  picked_up_at   TEXT,
  returned_at    TEXT,
  completed_at   TEXT,
  updated_at     TEXT    NOT NULL,
  CHECK (end_date >= start_date)
) STRICT;
CREATE INDEX loans_item ON loans (item_id, status);
CREATE INDEX loans_borrower ON loans (borrower_id, status);

-- One person can have at most one open request or loan for the same item.
-- This is what makes a double-tapped "Send request" harmless.
CREATE UNIQUE INDEX loans_one_open_per_borrower ON loans (item_id, borrower_id)
  WHERE status IN ('requested','approved','on_loan','return_pending');

-- The rules below are also enforced in the service layer, where they produce
-- friendly messages. The triggers are the last line of defence: even a bug in
-- application code cannot write an impossible state.

CREATE TRIGGER loans_not_own_item
BEFORE INSERT ON loans
WHEN NEW.borrower_id = (SELECT owner_id FROM items WHERE id = NEW.item_id)
BEGIN
  SELECT RAISE(ABORT, 'own_item');
END;

CREATE TRIGGER loans_valid_transition
BEFORE UPDATE OF status ON loans
WHEN NEW.status <> OLD.status AND NOT (
     (OLD.status = 'requested'      AND NEW.status IN ('approved','declined','cancelled'))
  OR (OLD.status = 'approved'       AND NEW.status IN ('on_loan','cancelled'))
  OR (OLD.status = 'on_loan'        AND NEW.status IN ('return_pending','completed'))
  OR (OLD.status = 'return_pending' AND NEW.status = 'completed')
)
BEGIN
  SELECT RAISE(ABORT, 'invalid_transition');
END;

CREATE TRIGGER loans_no_double_booking
BEFORE UPDATE OF status ON loans
WHEN NEW.status = 'approved' AND OLD.status <> 'approved'
BEGIN
  SELECT RAISE(ABORT, 'double_booking')
  WHERE EXISTS (
    SELECT 1 FROM loans o
    WHERE o.item_id = NEW.item_id
      AND o.id <> NEW.id
      AND o.status IN ('approved','on_loan','return_pending')
      AND o.start_date <= NEW.end_date
      AND NEW.start_date <= o.end_date
  );
END;

-- An item can physically be with only one borrower at a time.
CREATE TRIGGER loans_one_holder
BEFORE UPDATE OF status ON loans
WHEN NEW.status = 'on_loan' AND OLD.status <> 'on_loan'
BEGIN
  SELECT RAISE(ABORT, 'already_out')
  WHERE EXISTS (
    SELECT 1 FROM loans o
    WHERE o.item_id = NEW.item_id
      AND o.id <> NEW.id
      AND o.status IN ('on_loan','return_pending')
  );
END;

CREATE TABLE condition_checks (
  id         INTEGER PRIMARY KEY,
  loan_id    INTEGER NOT NULL REFERENCES loans (id) ON DELETE CASCADE,
  stage      TEXT    NOT NULL CHECK (stage IN ('pickup','return','received')),
  by_user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  condition  TEXT    NOT NULL CHECK (condition IN ('good','worn','problem')),
  note       TEXT    NOT NULL DEFAULT '' CHECK (length(note) <= 300),
  photo_id   TEXT    REFERENCES photos (id) ON DELETE SET NULL,
  created_at TEXT    NOT NULL,
  UNIQUE (loan_id, stage)
) STRICT;

CREATE TABLE notifications (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL,
  title      TEXT    NOT NULL,
  body       TEXT    NOT NULL DEFAULT '',
  loan_id    INTEGER REFERENCES loans (id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL,
  read_at    TEXT
) STRICT;
CREATE INDEX notifications_user ON notifications (user_id, id);

-- Append-only record of who did what. Never updated or shown to other members.
CREATE TABLE audit_log (
  id         INTEGER PRIMARY KEY,
  actor_id   INTEGER,
  action     TEXT    NOT NULL,
  entity     TEXT    NOT NULL,
  entity_id  INTEGER,
  detail     TEXT    NOT NULL DEFAULT '{}',
  created_at TEXT    NOT NULL
) STRICT;
CREATE INDEX audit_entity ON audit_log (entity, entity_id);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;
