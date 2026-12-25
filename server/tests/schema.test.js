import { beforeEach, expect, test } from 'vitest';
import { pool } from '../src/db.js';

let userId;

beforeEach(async () => {
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ('A', 'a@example.com', 'x') RETURNING id"
  );
  userId = rows[0].id;
});

function addReading({ date = '2026-10-15', slot = 'after_lunch', value = 120 } = {}) {
  return pool.query(
    'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4) RETURNING *',
    [userId, date, slot, value]
  );
}

test('gives a date back as YYYY-MM-DD text', async () => {
  const { rows } = await addReading();

  expect(rows[0].reading_date).toBe('2026-10-15');
});

test('refuses a second reading in the same slot', async () => {
  await addReading();

  await expect(addReading()).rejects.toMatchObject({ code: '23505' });
});

test.each([40, 600])('accepts the value %i', async (value) => {
  const { rows } = await addReading({ value });

  expect(rows[0].value).toBe(value);
});

test.each([{ value: 39 }, { value: 601 }, { slot: 'midnight' }])(
  'refuses a reading with %o',
  async (reading) => {
    await expect(addReading(reading)).rejects.toMatchObject({ code: '23514' });
  }
);

test('deletes the readings of a deleted user', async () => {
  await addReading();

  await pool.query('DELETE FROM users WHERE id = $1', [userId]);

  const { rows } = await pool.query('SELECT * FROM readings');
  expect(rows).toEqual([]);
});

const addOwner = (email) =>
  pool.query(
    "INSERT INTO users (name, email, password_hash, role) VALUES ('O', $1, 'x', 'OWNER_ADMIN')",
    [email]
  );

test('allows one owner at most, also when two are made at the same moment', async () => {
  const results = await Promise.allSettled([addOwner('b@example.com'), addOwner('c@example.com')]);

  expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
  await expect(pool.query("UPDATE users SET role = 'OWNER_ADMIN'")).rejects.toMatchObject({
    code: '23505',
  });
});

test('knows no other role', async () => {
  await expect(pool.query("UPDATE users SET role = 'ADMIN'")).rejects.toMatchObject({
    code: '23514',
  });
});

test.each([
  "UPDATE audit_log SET action = 'other'",
  'DELETE FROM audit_log',
  'TRUNCATE audit_log',
  'TRUNCATE users CASCADE; TRUNCATE audit_log',
])('the audit log refuses %s', async (statement) => {
  await pool.query("INSERT INTO audit_log (action) VALUES ('x')");

  await expect(pool.query(statement)).rejects.toThrow('The audit log cannot be changed.');
  const { rows } = await pool.query('SELECT action FROM audit_log');
  expect(rows).toEqual([{ action: 'x' }]);
});

test('a line of the audit log can be removed after a year', async () => {
  await pool.query(`INSERT INTO audit_log (action, at) VALUES
    ('old', now() - interval '366 days'), ('young', now() - interval '364 days')`);

  await pool.query("DELETE FROM audit_log WHERE action = 'old'");
  await expect(pool.query('DELETE FROM audit_log')).rejects.toThrow('cannot be changed');
});

test.each(['120', 'chrome 1', ''])('a login keeps no device word such as "%s"', async (word) => {
  const insert = pool.query(
    `INSERT INTO logins (login_id, user_id, password_version, expires_at, browser, system, device)
     VALUES (gen_random_uuid(), $1, 0, now(), $2, 'linux', 'computer')`,
    [userId, word]
  );

  await expect(insert).rejects.toMatchObject({ code: '23514' });
});
