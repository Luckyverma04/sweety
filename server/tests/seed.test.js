import bcrypt from 'bcrypt';
import { afterEach, expect, test, vi } from 'vitest';
import { buildDemoReadings, DEMO_USER, seedDemoUser } from '../db/seedDemoUser.js';
import { pool } from '../src/db.js';

const TODAY = '2026-10-15';

afterEach(() => {
  vi.restoreAllMocks();
});

async function countRows(table) {
  const { rows } = await pool.query(`SELECT count(*) FROM ${table}`);
  return Number(rows[0].count);
}

test.each([
  ['2026-10-15', 178, '2026-09-01'],
  ['2026-01-01', 126, '2025-12-01'],
  ['2024-03-01', 118, '2024-02-01'],
])('builds readings up to %s', (today, count, firstDate) => {
  const readings = buildDemoReadings(today);

  expect(readings).toHaveLength(count);
  expect(readings[0].date).toBe(firstDate);
  expect(readings.filter((reading) => reading.date === today)).toHaveLength(2);
});

test('seeding twice leaves one demo user with the same readings', async () => {
  await seedDemoUser(TODAY);
  await seedDemoUser(TODAY);

  expect(await countRows('users')).toBe(1);
  expect(await countRows('readings')).toBe(178);
});

test("keeps another user's readings", async () => {
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ('A', 'a@example.com', 'x') RETURNING id"
  );
  await pool.query(
    "INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, 'morning_fasting', 120)",
    [rows[0].id, TODAY]
  );

  await seedDemoUser(TODAY);

  const result = await pool.query('SELECT * FROM readings WHERE user_id = $1', [rows[0].id]);
  expect(result.rows).toHaveLength(1);
});

test('stores the demo password as a hash', async () => {
  await seedDemoUser(TODAY);

  const { rows } = await pool.query('SELECT password_hash FROM users');
  expect(rows[0].password_hash).not.toBe(DEMO_USER.password);
  expect(await bcrypt.compare(DEMO_USER.password, rows[0].password_hash)).toBe(true);
});

test('keeps the old data when seeding fails', async () => {
  await seedDemoUser(TODAY);
  // A missing hash makes the insert fail after the old user has been deleted.
  vi.spyOn(bcrypt, 'hash').mockResolvedValueOnce(null);

  await expect(seedDemoUser(TODAY)).rejects.toThrow();

  expect(await countRows('users')).toBe(1);
  expect(await countRows('readings')).toBe(178);
});
