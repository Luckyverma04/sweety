import { config } from '../../config.js';
import { pool } from '../../db.js';
import { PERIOD_START } from '../../utils/adminQuery.js';

// What Brevo's free plan allows in a day.
export const DAILY_LIMIT = 300;

async function countPerDay(days) {
  const { rows } = await pool.query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
       (count(e.id) FILTER (WHERE e.result = 'sent'))::int AS sent,
       (count(e.id) FILTER (WHERE e.result <> 'sent'))::int AS failed
     FROM generate_series((${PERIOD_START}) AT TIME ZONE $1, now() AT TIME ZONE $1, '1 day') AS d
     LEFT JOIN email_log e ON e.at >= d AT TIME ZONE $1
       AND e.at < (d + interval '1 day') AT TIME ZONE $1
     GROUP BY d ORDER BY d`,
    [config.timeZone, days]
  );
  return rows;
}

async function countResults(days) {
  const { rows } = await pool.query(
    `SELECT purpose, result, reason, count(*)::int AS emails,
       round(percentile_cont(0.5) WITHIN GROUP (ORDER BY took_ms))::int AS "medianMs"
     FROM email_log WHERE at >= ${PERIOD_START}
     GROUP BY purpose, result, reason ORDER BY purpose, result, reason`,
    [config.timeZone, days]
  );
  return rows;
}

// Only codes from an email, not the refused tries at the Control Center.
async function countCodes(days) {
  const { rows } = await pool.query(
    `SELECT (count(*) FILTER (WHERE name = 'code_refused' AND detail <> 'console'))::int
         AS "codesRefused",
       (count(*) FILTER (WHERE name = 'email_verified'))::int AS confirmed
     FROM events WHERE kind = 'account' AND at >= ${PERIOD_START}`,
    [config.timeZone, days]
  );
  return rows[0];
}

export async function countLastDay() {
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE result = 'sent')::int AS sent,
       count(*) FILTER (WHERE result <> 'sent')::int AS failed
     FROM email_log WHERE at > now() - interval '24 hours'`
  );
  return rows[0];
}

export async function readEmails(days) {
  const [perDay, results, codes, lastDay] = await Promise.all([
    countPerDay(days),
    countResults(days),
    countCodes(days),
    countLastDay(),
  ]);
  return { isEmailOn: config.isEmailOn, limit: DAILY_LIMIT, lastDay, perDay, results, ...codes };
}
