import { config, getLinkOrigin } from '../config.js';
import { inTransaction, pool } from '../db.js';
import { DEFAULT_SLOTS } from '../utils/reminderTimes.js';

// 'off': this server sends no reminder emails. 'unconfirmed': the person has to confirm their
// address first, with a code. The link that turns the emails off needs API_URL or APP_URL, and
// without REMINDER_SECRET the address that sends them does not exist.
export function getEmailState({ isEmailConfirmed }) {
  if (!config.isEmailOn || !config.reminderSecret || !getLinkOrigin()) return 'off';
  return isEmailConfirmed ? 'confirmed' : 'unconfirmed';
}

// Off, with the suggested times, for someone who has never saved them.
export async function readReminderSettings(userId) {
  const { rows } = await pool.query(
    `SELECT COALESCE(s.is_on, false) AS "isOn", COALESCE(s.by_email, false) AS "byEmail",
       u.time_zone AS "timeZone", s.slots
     FROM users u LEFT JOIN reminder_settings s ON s.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  return { ...rows[0], slots: rows[0].slots ?? DEFAULT_SLOTS };
}

// Says whether reminders were on before. since starts again when something changed, so that no
// reminder comes for a time that had passed already.
export function saveReminderSettings(userId, { isOn, byEmail, timeZone, slots }, now = new Date()) {
  return inTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT COALESCE(s.is_on, false) AS "wasOn", u.time_zone AS "oldZone"
       FROM users u LEFT JOIN reminder_settings s ON s.user_id = u.id
       WHERE u.id = $1 FOR UPDATE OF u`,
      [userId]
    );
    const { wasOn, oldZone } = rows[0];
    await client.query('UPDATE users SET time_zone = $2 WHERE id = $1', [userId, timeZone]);
    await client.query(
      `INSERT INTO reminder_settings AS old (user_id, is_on, by_email, slots, since)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         is_on = excluded.is_on, by_email = excluded.by_email, slots = excluded.slots,
         since = CASE WHEN $6 OR (old.is_on, old.by_email, old.slots)
             IS DISTINCT FROM (excluded.is_on, excluded.by_email, excluded.slots)
           THEN excluded.since ELSE old.since END`,
      [userId, isOn, byEmail, JSON.stringify(slots), now, oldZone !== timeZone]
    );
    return wasOn;
  });
}

export async function turnEmailsOff(userId) {
  await pool.query('UPDATE reminder_settings SET by_email = false WHERE user_id = $1', [userId]);
}
