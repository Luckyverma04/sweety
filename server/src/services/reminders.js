import { config } from '../config.js';
import { pool } from '../db.js';
import { HttpError } from '../utils/httpError.js';
import { clockOf, findDueTimes } from '../utils/reminderTimes.js';

// Reminders: making the ones that are due, and what a person does with their own.

export const PAGE_SIZE = 20;
// The most that one run adds. The next run takes the rest.
const MOST_PER_RUN = 1000;
const ONE_HOUR = 60 * 60_000;
// The largest INTEGER in PostgreSQL.
const MAX_ID = 2147483647;

// The slot of a reminder r has been recorded meanwhile.
const hasReading = (r, date, slot) =>
  `EXISTS (SELECT 1 FROM readings x
     WHERE x.user_id = ${r} AND x.reading_date = ${date} AND x.slot = ${slot})`;

// Who has to be reminded of what. $1 is the list of due times, $2 the time zone of the app, $3 one
// user or null. Never the owner or a disabled account, and never a slot that has a reading.
export const DUE = `
  FROM jsonb_to_recordset($1) AS d(zone text, date date, time text, due_at timestamptz)
  JOIN users u ON COALESCE(u.time_zone, $2) = d.zone AND u.role = 'USER' AND u.disabled_at IS NULL
  JOIN reminder_settings s ON s.user_id = u.id AND s.is_on AND d.due_at >= s.since
  CROSS JOIN LATERAL jsonb_each(s.slots) AS t(slot, chosen)
  WHERE t.chosen->>'time' = d.time AND t.chosen->>'isOn' = 'true'
    AND ($3::int IS NULL OR u.id = $3)
    AND NOT ${hasReading('u.id', 'd.date', 't.slot')}`;

// The due times of every time zone that someone who can be reminded is in, as JSON for DUE.
export async function listDueTimes(now, { userId = null, isCatchUp = false } = {}) {
  const { rows } = await pool.query(
    `SELECT DISTINCT COALESCE(u.time_zone, $1) AS zone
     FROM users u JOIN reminder_settings s ON s.user_id = u.id AND s.is_on
     WHERE u.role = 'USER' AND u.disabled_at IS NULL AND ($2::int IS NULL OR u.id = $2)`,
    [config.timeZone, userId]
  );
  return JSON.stringify(rows.flatMap(({ zone }) => findDueTimes(zone, now, { isCatchUp })));
}

// Adds the reminders of the app that are due. Safe to run again and again. Says how many were new.
export async function addAppReminders({ userId = null, isCatchUp = false, now = new Date() } = {}) {
  const due = await listDueTimes(now, { userId, isCatchUp });
  if (due === '[]') return 0;
  const { rowCount } = await pool.query(
    `INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at)
     SELECT u.id, d.date, t.slot, 'app', d.due_at, $4::timestamptz ${DUE}
       AND NOT EXISTS (SELECT 1 FROM reminders n WHERE n.user_id = u.id
         AND n.reading_date = d.date AND n.slot = t.slot AND n.channel = 'app')
     ORDER BY d.due_at, u.id LIMIT $5
     ON CONFLICT DO NOTHING`,
    [due, config.timeZone, userId, now, MOST_PER_RUN]
  );
  return rowCount;
}

// What a reminder n of the app counts as now. $2 is the time. A snooze that is over is unread again.
const STATE = `CASE
  WHEN ${hasReading('n.user_id', 'n.reading_date', 'n.slot')} THEN 'recorded'
  WHEN n.state = 'snoozed' AND n.snoozed_until <= $2 THEN 'unread'
  ELSE n.state END`;

export async function countUnread(userId, now = new Date()) {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS unread FROM reminders n
     WHERE n.user_id = $1 AND n.channel = 'app' AND ${STATE} = 'unread'`,
    [userId, now]
  );
  return rows[0].unread;
}

// The newest first. One more than a page is read, to know if there is a next one. time and
// snoozedTime are what the clocks of the person's zone show, because a page does not know the zone.
export async function listReminders(userId, page, zone, now = new Date()) {
  const { rows } = await pool.query(
    `SELECT n.id, n.reading_date AS date, n.slot, n.due_at AS "dueAt", ${STATE} AS state,
       CASE WHEN ${STATE} = 'snoozed' THEN n.snoozed_until END AS "snoozedUntil"
     FROM reminders n
     WHERE n.user_id = $1 AND n.channel = 'app'
     ORDER BY n.due_at DESC, n.id DESC
     LIMIT $3 OFFSET $4`,
    [userId, now, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]
  );
  const reminders = rows.slice(0, PAGE_SIZE).map((row) => ({
    ...row,
    time: clockOf(row.dueAt, zone),
    snoozedTime: row.snoozedUntil && clockOf(row.snoozedUntil, zone),
  }));
  return { reminders, hasMore: rows.length > PAGE_SIZE };
}

// Another person's reminder looks the same as a missing one.
async function changeReminder(userId, id, change, params = []) {
  const isPossible = /^\d+$/.test(id) && Number(id) <= MAX_ID;
  const { rowCount } = isPossible
    ? await pool.query(
        `UPDATE reminders SET ${change} WHERE id = $1 AND user_id = $2 AND channel = 'app'`,
        [id, userId, ...params]
      )
    : { rowCount: 0 };
  if (rowCount === 0) throw new HttpError(404, 'This reminder does not exist.');
}

export function markRead(userId, id) {
  return changeReminder(
    userId,
    id,
    "state = CASE WHEN state = 'dismissed' THEN state ELSE 'read' END"
  );
}

export function dismissReminder(userId, id) {
  return changeReminder(userId, id, "state = 'dismissed'");
}

export async function snoozeReminder(userId, id, now = new Date()) {
  const until = new Date(now.getTime() + ONE_HOUR);
  await changeReminder(userId, id, "state = 'snoozed', snoozed_until = $3", [until]);
  return until;
}

// A snooze that still runs stays.
export async function markAllRead(userId, now = new Date()) {
  await pool.query(
    `UPDATE reminders SET state = 'read'
     WHERE user_id = $1 AND channel = 'app'
       AND (state = 'unread' OR (state = 'snoozed' AND snoozed_until <= $2))`,
    [userId, now]
  );
}

// What an answer to a page says about reminders, after making the ones that are due for this person.
// A problem here must not stop the answer that carries it.
export async function readRemindersForPage({ id, role, reminderSlots }) {
  if (role !== 'USER' || !reminderSlots) return {};
  try {
    await addAppReminders({ userId: id, isCatchUp: true });
    return { reminderSlots, unreadReminders: await countUnread(id) };
  } catch (error) {
    console.error('Reminders were not read:', error.message);
    return { reminderSlots };
  }
}
