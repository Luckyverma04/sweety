import request from 'supertest';
import { expect, test } from 'vitest';
import { createTables } from '../db/createTables.js';
import { seedDemoUser } from '../db/seedDemoUser.js';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { getUsageChoice } from '../src/services/users.js';

const DEMO = { email: 'demo@example.com', password: 'demo-password' };

// Turns the tables back into those of the first version of Sweety: users and readings only.
function removeNewParts() {
  return pool.query(`DROP TABLE cancelled_logins, email_codes, registrations, owner_login,
      owner_sessions, logins, audit_log, events, email_log,
      request_stats, server_errors, app_settings, feedback, reminder_settings, reminders;
    DROP FUNCTION protect_audit_log;
    ALTER TABLE users DROP COLUMN password_version, DROP COLUMN role, DROP COLUMN disabled_at,
      DROP COLUMN shares_usage, DROP COLUMN usage_version, DROP COLUMN time_zone,
      DROP COLUMN email_confirmed_at`);
}

async function listColumns() {
  const { rows } = await pool.query(
    `SELECT table_name, column_name, data_type, is_nullable, column_default
     FROM information_schema.columns WHERE table_schema = 'public'
     ORDER BY table_name, column_name`
  );
  return rows;
}

// Indexes, rules and triggers, which the columns do not show.
async function listRules() {
  const { rows } = await pool.query(
    `SELECT indexdef AS rule FROM pg_indexes WHERE schemaname = 'public'
     UNION ALL SELECT conrelid::regclass || ' ' || pg_get_constraintdef(oid) FROM pg_constraint
       WHERE connamespace = 'public'::regnamespace
     UNION ALL SELECT pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal
     ORDER BY rule`
  );
  return rows.map((row) => row.rule);
}

async function readData() {
  const users = await pool.query(
    'SELECT id, name, email, password_hash, created_at FROM users ORDER BY id'
  );
  const readings = await pool.query('SELECT * FROM readings ORDER BY id');
  return { users: users.rows, readings: readings.rows };
}

test('db:setup brings an old database up to date, twice, and changes no user and no reading', async () => {
  const newColumns = await listColumns();
  const newRules = await listRules();
  await seedDemoUser('2026-10-15');
  await removeNewParts();
  const before = await readData();

  await createTables();
  await createTables();

  expect(await listColumns()).toEqual(newColumns);
  expect(await listRules()).toEqual(newRules);
  expect(await readData()).toEqual(before);
  expect(before.readings).toHaveLength(178);
});

test('users from before can log in with emails on, and need no code', async () => {
  await seedDemoUser('2026-10-15');
  await removeNewParts();
  await createTables();
  config.isEmailOn = true;

  expect((await request(app).post('/api/auth/login').send(DEMO)).status).toBe(200);
  config.isEmailOn = false;
});

test('every account from before is a USER and is not disabled', async () => {
  await seedDemoUser('2026-10-15');
  await removeNewParts();
  await createTables();

  const { rows } = await pool.query('SELECT role, disabled_at FROM users');
  expect(rows).toEqual([{ role: 'USER', disabled_at: null }]);
});

test('an email log from before takes reminders, and keeps its lines', async () => {
  await pool.query(`ALTER TABLE email_log DROP CONSTRAINT email_log_purpose_check,
    ADD CONSTRAINT email_log_purpose_check
      CHECK (purpose IN ('verify', 'account_exists', 'reset', 'password_changed'))`);
  const note = (purpose) =>
    pool.query(
      "INSERT INTO email_log (at, purpose, result, took_ms) VALUES (now(), $1, 'sent', 1)",
      [purpose]
    );
  await note('verify');

  await createTables();
  await createTables();
  await note('reminder');

  const { rows } = await pool.query('SELECT purpose FROM email_log ORDER BY id');
  expect(rows).toEqual([{ purpose: 'verify' }, { purpose: 'reminder' }]);
});

test('a database from main keeps every answer and event, and a yes is asked again', async () => {
  await pool.query('ALTER TABLE users DROP COLUMN usage_version');
  await pool.query(`INSERT INTO users (name, email, password_hash, shares_usage) VALUES
    ('yes', 'yes@example.com', 'x', true), ('no', 'no@example.com', 'x', false)`);
  await pool.query(`INSERT INTO events (at, kind, name, user_id, browser, system, device)
    SELECT now(), 'usage', 'reading_added', id, 'other', 'other', 'computer'
    FROM users WHERE name = 'yes'`);

  await createTables();
  await createTables();

  const { rows } = await pool.query(
    `SELECT shares_usage AS "sharesUsage", usage_version AS "usageVersion", role
     FROM users ORDER BY id`
  );
  const choices = rows.map((user) => getUsageChoice({ ...user, hasOwner: true }));
  expect(choices).toEqual(['again', 'off']);
  expect((await pool.query('SELECT count(*)::int AS rows FROM events')).rows).toEqual([{ rows: 1 }]);
});
