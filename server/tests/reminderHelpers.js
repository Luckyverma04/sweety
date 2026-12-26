import { pool } from '../src/db.js';
import { DEFAULT_SLOTS } from '../src/utils/reminderTimes.js';

// Reminders turned on long ago, so that every time of the test is after it.
export async function turnOn(userId, { byEmail = false, slots = DEFAULT_SLOTS, zone = null } = {}) {
  await pool.query('UPDATE users SET time_zone = $2, email_confirmed_at = now() WHERE id = $1', [
    userId,
    zone,
  ]);
  await pool.query(
    `INSERT INTO reminder_settings (user_id, is_on, by_email, slots, since)
     VALUES ($1, true, $2, $3, '2026-01-01')`,
    [userId, byEmail, JSON.stringify(slots)]
  );
}

export async function addPeople(count, options) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     SELECT 'p' || n, 'p' || n || '@example.com', 'x' FROM generate_series(1, $1) AS n
     RETURNING id`,
    [count]
  );
  for (const { id } of rows) await turnOn(id, options);
  return rows.map((row) => row.id);
}

export async function listStored(channel = 'app') {
  const { rows } = await pool.query(
    `SELECT user_id, reading_date AS date, slot FROM reminders WHERE channel = $1
     ORDER BY user_id, due_at`,
    [channel]
  );
  return rows.map((row) => `${row.user_id} ${row.date} ${row.slot}`);
}
