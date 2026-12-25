import { config } from '../../config.js';
import { pool } from '../../db.js';
import { PERIOD_START } from '../../utils/adminQuery.js';

async function countPerDay(days) {
  const { rows } = await pool.query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
       (count(e.id) FILTER (WHERE e.name = 'login_failed'))::int AS "failedLogins",
       (count(e.id) FILTER (WHERE e.name = 'code_refused' AND e.detail <> 'console'))::int
         AS "refusedCodes",
       (count(e.id) FILTER (WHERE e.detail = 'console'))::int AS "refusedConsole",
       (count(e.id) FILTER (WHERE e.name = 'limit_reached'))::int AS limits
     FROM generate_series((${PERIOD_START}) AT TIME ZONE $1, now() AT TIME ZONE $1, '1 day') AS d
     LEFT JOIN events e ON e.name IN ('login_failed', 'code_refused', 'limit_reached')
       AND e.at >= d AT TIME ZONE $1 AND e.at < (d + interval '1 day') AT TIME ZONE $1
     GROUP BY d ORDER BY d`,
    [config.timeZone, days]
  );
  return rows;
}

// The accounts that someone tried. A failed login with an unknown address has no account.
async function listAccounts(days) {
  const { rows } = await pool.query(
    `SELECT e.user_id AS "userId", u.name, u.role = 'OWNER_ADMIN' AS "isOwner",
       count(*)::int AS failed, max(e.at) AS "lastAt"
     FROM events e JOIN users u ON u.id = e.user_id
     WHERE e.name = 'login_failed' AND e.at >= ${PERIOD_START}
     GROUP BY e.user_id, u.name, u.role ORDER BY failed DESC, "lastAt" DESC LIMIT 20`,
    [config.timeZone, days]
  );
  return rows;
}

export async function readSecurity(days) {
  const [perDay, accounts] = await Promise.all([countPerDay(days), listAccounts(days)]);
  return { perDay, accounts };
}
