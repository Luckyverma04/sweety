import { config } from '../../config.js';
import { pool } from '../../db.js';
import { agreedSql } from '../../utils/usageConsent.js';
import { PERIOD_START } from '../../utils/adminQuery.js';
import { getRecordingState } from '../record.js';
import { countLastDay, DAILY_LIMIT } from './emails.js';
import { countOpenFeedback } from './feedback.js';

// This many failed logins of one account in 24 hours are worth a look.
const MANY_FAILED = 5;

// "Active" is a user with at least one usage entry, so it counts only people who share.
async function countPeople() {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS users,
       (count(*) FILTER (WHERE created_at > now() - interval '7 days'))::int AS "newThisWeek",
       (count(*) FILTER (WHERE ${agreedSql()}))::int AS sharing
     FROM users WHERE role = 'USER'`
  );
  return rows[0];
}

async function countActive() {
  const { rows } = await pool.query(
    `SELECT
       count(DISTINCT user_id) FILTER (WHERE at >= date_trunc('day', now(), $1))::int
         AS "activeToday",
       count(DISTINCT user_id) FILTER (WHERE at >= ${PERIOD_START})::int AS "activeWeek",
       count(DISTINCT user_id)::int AS "activeMonth"
     FROM events
     WHERE kind = 'usage' AND at >= date_trunc('day', now(), $1) - interval '29 days'`,
    [config.timeZone, 7]
  );
  return rows[0];
}

// One row for each day of the period, also for a day when nobody came.
async function countPerDay(days) {
  const { rows } = await pool.query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day, count(DISTINCT e.user_id)::int AS people
     FROM generate_series((${PERIOD_START}) AT TIME ZONE $1, now() AT TIME ZONE $1, '1 day') AS d
     LEFT JOIN events e ON e.kind = 'usage' AND e.at >= d AT TIME ZONE $1
       AND e.at < (d + interval '1 day') AT TIME ZONE $1
     GROUP BY d ORDER BY d`,
    [config.timeZone, days]
  );
  return rows;
}

async function findFailedLogins() {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS accounts, max(tries)::int AS most FROM (
       SELECT count(*) AS tries FROM events
       WHERE name = 'login_failed' AND user_id IS NOT NULL AND at > now() - interval '24 hours'
       GROUP BY user_id HAVING count(*) >= $1) AS often`,
    [MANY_FAILED]
  );
  return rows[0];
}

// Places in the code that failed in the last 24 hours.
async function countServerErrors() {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS errors FROM server_errors
     WHERE last_at > now() - interval '24 hours'`
  );
  return rows[0].errors;
}

async function timeDatabase() {
  const start = performance.now();
  await pool.query('SELECT 1');
  return Math.round(performance.now() - start);
}

export async function readOverview(days) {
  const [people, active, perDay, failedLogins, emails, serverErrors, openFeedback, databaseMs] = await Promise.all([
    countPeople(),
    countActive(),
    countPerDay(days),
    findFailedLogins(),
    countLastDay(),
    countServerErrors(),
    countOpenFeedback(),
    timeDatabase(),
  ]);
  return {
    ...people,
    ...active,
    perDay,
    needs: { failedLogins, failedEmails: emails.failed, serverErrors, openFeedback, isFull: getRecordingState().isFull },
    running: {
      databaseMs,
      upSince: new Date(Date.now() - process.uptime() * 1000),
      emails: config.isEmailOn ? { sent: emails.sent, limit: DAILY_LIMIT } : null,
    },
  };
}
