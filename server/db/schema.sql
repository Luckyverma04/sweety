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
