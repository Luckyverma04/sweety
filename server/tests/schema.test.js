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
