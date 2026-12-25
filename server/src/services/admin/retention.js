import { pool } from '../../db.js';
import { agreedSql } from '../../utils/usageConsent.js';
import { cleanUp, getLastCleanUp } from '../cleanUp.js';
import { readSettings } from '../settings.js';
import { writeAudit } from './audit.js';

// Every table that exists for the Control Center, with the column that says how old a row is.
const TABLES = [
  ['events', 'at'],
  ['logins', 'started_at'],
  ['email_log', 'at'],
  ['request_stats', 'hour'],
  ['server_errors', 'first_at'],
  ['feedback', 'at'],
  ['audit_log', 'at'],
];

// Names from the list above, never from a request.
async function measure([table, column]) {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS rows, min(${column}) AS oldest,
       pg_total_relation_size('${table}')::int AS bytes FROM ${table}`
  );
  return { table, ...rows[0] };
}

async function countChoices() {
  const { rows } = await pool.query(
    // A yes to less than is counted now is not answered yet.
    `SELECT (count(*) FILTER (WHERE ${agreedSql()}))::int AS yes,
       (count(*) FILTER (WHERE NOT shares_usage))::int AS no,
       (count(*) FILTER (WHERE shares_usage IS NULL
         OR (shares_usage AND ${agreedSql()} IS NOT TRUE)))::int AS "notAsked"
     FROM users WHERE role = 'USER'`
  );
  return rows[0];
}

export async function readRetention() {
  const [tables, choices, settings] = await Promise.all([
    Promise.all(TABLES.map(measure)),
    countChoices(),
    readSettings(),
  ]);
  const { usageDays, accountDays } = settings;
  return { tables, choices, usageDays, accountDays, lastCleanUpAt: getLastCleanUp() };
}

export async function cleanUpNow() {
  // It says what went wrong in the log. The owner must not read that it worked.
  if (!(await cleanUp())) throw new Error('The clean-up failed.');
  await writeAudit(null, 'clean_up_run', null);
}
