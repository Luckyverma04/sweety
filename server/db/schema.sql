CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Goes up with every new password. A login remembers the number, so a new password ends all old
-- logins. It has a statement of its own, because CREATE TABLE changes no table that exists already.
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_version INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS readings (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  slot         VARCHAR(20) NOT NULL CHECK (slot IN
    ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')),
  value        SMALLINT NOT NULL CHECK (value BETWEEN 40 AND 600),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, reading_date, slot)
);

-- Logins that were ended with Log out. A row is needed only until the token would expire by itself.
CREATE TABLE IF NOT EXISTS cancelled_logins (
  login_id   UUID PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

-- The newest code for each address and purpose. code_hash is empty once the code was used. A row can
-- belong to an address that has no account, so the answers for both kinds of address are the same.
CREATE TABLE IF NOT EXISTS email_codes (
  email         VARCHAR(255) NOT NULL,
  purpose       VARCHAR(20) NOT NULL CHECK (purpose IN ('register', 'reset_password')),
  code_hash     TEXT,
  expires_at    TIMESTAMPTZ NOT NULL,
  attempts      INTEGER NOT NULL DEFAULT 0,
  emails_sent   INTEGER NOT NULL DEFAULT 1,
  next_email_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (email, purpose)
);

-- People who still have to enter the code from the email. With it, they become a user.
CREATE TABLE IF NOT EXISTS registrations (
  email         VARCHAR(255) PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The Owner Control Center. There are two kinds of account. The website can set neither:
-- only `npm run owner` makes the owner, and the index lets the database hold one at most.
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'USER'
  CHECK (role IN ('USER', 'OWNER_ADMIN'));
CREATE UNIQUE INDEX IF NOT EXISTS users_one_owner ON users (role) WHERE role = 'OWNER_ADMIN';
ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled_at TIMESTAMPTZ;
-- Whether this person lets Sweety count what they use. Empty until they are asked and answer.
ALTER TABLE users ADD COLUMN IF NOT EXISTS shares_usage BOOLEAN;

-- The owner's second step: the key that the phone app shares, encrypted, and the recovery codes,
-- hashed. last_step stops a code from working twice, tries and tried_at stop guessing.
CREATE TABLE IF NOT EXISTS owner_login (
  user_id         INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  totp_secret     TEXT NOT NULL,
  last_step       BIGINT NOT NULL,
  recovery_hashes TEXT[] NOT NULL,
  tries           INTEGER NOT NULL DEFAULT 0,
  tried_at        TIMESTAMPTZ
);

-- Who has passed the second step. Only the hash of the cookie is stored. login_id is the diary
-- login that it belongs to, so the cookie is useless without that one.
CREATE TABLE IF NOT EXISTS owner_sessions (
  token_hash   TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  login_id     UUID NOT NULL,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A list of logins for the owner, filled only once there is an owner. It decides nothing:
-- cancelled_logins and password_version do. The device words cannot hold a digit, so no version
-- number or other detail of a browser fits in.
CREATE TABLE IF NOT EXISTS logins (
  login_id         UUID PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  password_version INTEGER NOT NULL,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  seen_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at       TIMESTAMPTZ NOT NULL,
  browser          TEXT NOT NULL CHECK (browser ~ '^[a-z_]+$'),
  system           TEXT NOT NULL CHECK (system ~ '^[a-z_]+$'),
  device           TEXT NOT NULL CHECK (device ~ '^[a-z_]+$')
);
CREATE INDEX IF NOT EXISTS logins_user_id ON logins (user_id);

-- What people did: see utils/eventList.js. The words cannot hold a digit, so no value, date or code
-- fits in a row. Only the time and the two ids are numbers.
CREATE TABLE IF NOT EXISTS events (
  id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at      TIMESTAMPTZ NOT NULL,
  kind    TEXT NOT NULL CHECK (kind IN ('account', 'usage')),
  name    TEXT NOT NULL CHECK (name ~ '^[a-z_]+$'),
  detail  TEXT CHECK (detail ~ '^[a-z_]+$'),
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  browser TEXT NOT NULL CHECK (browser ~ '^[a-z_]+$'),
  system  TEXT NOT NULL CHECK (system ~ '^[a-z_]+$'),
  device  TEXT NOT NULL CHECK (device ~ '^[a-z_]+$')
);
CREATE INDEX IF NOT EXISTS events_at ON events (at);
CREATE INDEX IF NOT EXISTS events_user_id ON events (user_id, id);

-- What came of each email: no address and no code. reason is Brevo's short code.
CREATE TABLE IF NOT EXISTS email_log (
  id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at      TIMESTAMPTZ NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify', 'account_exists', 'reset', 'password_changed')),
  result  TEXT NOT NULL CHECK (result IN ('sent', 'refused', 'no_answer')),
  reason  TEXT CHECK (reason ~ '^[a-z_]+$'),
  took_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS email_log_at ON email_log (at);

-- How many requests each route had in an hour, and how many took under 100, 300 and 1000 ms.
CREATE TABLE IF NOT EXISTS request_stats (
  hour       TIMESTAMPTZ NOT NULL,
  route      TEXT NOT NULL,
  requests   INTEGER NOT NULL,
  refused    INTEGER NOT NULL,
  failures   INTEGER NOT NULL,
  under_100  INTEGER NOT NULL,
  under_300  INTEGER NOT NULL,
  under_1000 INTEGER NOT NULL,
  PRIMARY KEY (hour, route)
);

-- Where the server failed: the kind of error and the line of our code, never its message.
CREATE TABLE IF NOT EXISTS server_errors (
  route    TEXT NOT NULL,
  type     TEXT NOT NULL,
  place    TEXT NOT NULL,
  first_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  times    INTEGER NOT NULL,
  PRIMARY KEY (route, type, place)
);

-- What the owner has set: see utils/settingList.js. A missing row means the standard value.
CREATE TABLE IF NOT EXISTS app_settings (
  name       TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- What people wrote to the owner. Every number is replaced before it is stored, and the database
-- takes none, so that no glucose value or date is kept here.
CREATE TABLE IF NOT EXISTS feedback (
  id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic   TEXT NOT NULL CHECK (topic IN ('problem', 'idea', 'other')),
  message TEXT NOT NULL CHECK (message !~ '[0-9]'),
  is_done BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS feedback_user_id ON feedback (user_id);

-- What the owner did. user_id has no foreign key, so a line stays when the account is deleted.
CREATE TABLE IF NOT EXISTS audit_log (
  id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  action  TEXT NOT NULL,
  user_id INTEGER,
  detail  TEXT
);

-- A line can be neither changed nor removed for a year. This stops the app and mistakes, not
-- someone with the database password, who could drop the trigger.
CREATE OR REPLACE FUNCTION protect_audit_log() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.at < now() - interval '1 year' THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'The audit log cannot be changed.';
END $$;
CREATE OR REPLACE TRIGGER audit_log_rows BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION protect_audit_log();
CREATE OR REPLACE TRIGGER audit_log_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION protect_audit_log();

-- User journey. usage_version says which list of counted things a person said yes to: see
-- src/utils/usageConsent.js. It is empty for a yes from before, so that person is asked again.
ALTER TABLE users ADD COLUMN IF NOT EXISTS usage_version INTEGER;

-- Reminders (feature/smart-reading-reminders). Only adds, and can run again and again.

-- The person's own time zone decides their "today". Empty: APP_TIMEZONE, as before.
ALTER TABLE users ADD COLUMN IF NOT EXISTS time_zone TEXT;
-- When a code from an email proved the address. Reminder emails go only to such an address.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_confirmed_at TIMESTAMPTZ;

-- slots is { slot: { "isOn": true, "time": "07:00" } }. No reminder is made for a time before since,
-- so that turning reminders on in the evening sends nothing for the morning.
CREATE TABLE IF NOT EXISTS reminder_settings (
  user_id  INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_on    BOOLEAN NOT NULL,
  by_email BOOLEAN NOT NULL,
  slots    JSONB NOT NULL,
  since    TIMESTAMPTZ NOT NULL
);

-- A row is added before anything is sent, and the UNIQUE rule lets only one be added: so nothing is
-- sent twice, also by two runs at the same moment. state is used only by the rows of the app.
CREATE TABLE IF NOT EXISTS reminders (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date  DATE NOT NULL,
  slot          VARCHAR(20) NOT NULL CHECK (slot IN
    ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')),
  channel       TEXT NOT NULL CHECK (channel IN ('app', 'email')),
  state         TEXT NOT NULL DEFAULT 'unread'
    CHECK (state IN ('unread', 'read', 'dismissed', 'snoozed')),
  snoozed_until TIMESTAMPTZ,
  due_at        TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, reading_date, slot, channel)
);
-- For the daily limit of emails and for the clean-up.
CREATE INDEX IF NOT EXISTS reminders_created_at ON reminders (created_at);

-- A reminder is one more kind of email. The rule is replaced, because a CHECK cannot be widened.
ALTER TABLE email_log DROP CONSTRAINT IF EXISTS email_log_purpose_check;
ALTER TABLE email_log ADD CONSTRAINT email_log_purpose_check
  CHECK (purpose IN ('verify', 'account_exists', 'reset', 'password_changed', 'reminder'));
