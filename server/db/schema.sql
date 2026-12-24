CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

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
