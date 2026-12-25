import { config } from '../../config.js';
import { pool } from '../../db.js';
import { PERIOD_START } from '../../utils/adminQuery.js';
import { agreedSql } from '../../utils/usageConsent.js';

const WEEKS = 8;

// How many of the people who were active in the period used each feature.
async function countAdoption(days) {
  const { rows } = await pool.query(
    `SELECT count(DISTINCT user_id)::int AS active,
       count(DISTINCT user_id) FILTER (WHERE name IN ('reading_added', 'reading_changed', 'reading_deleted'))::int AS readings,
       count(DISTINCT user_id) FILTER (WHERE name = 'report_viewed')::int AS reports,
       count(DISTINCT user_id) FILTER (WHERE name = 'csv_exported')::int AS exports,
       count(DISTINCT user_id) FILTER (WHERE name = 'feedback_sent')::int AS feedback
     FROM events WHERE kind = 'usage' AND at >= ${PERIOD_START}`,
    [config.timeZone, days]
  );
  return rows[0];
}

async function countActions(days) {
  const { rows } = await pool.query(
    `SELECT name, detail, count(*)::int AS times FROM events
     WHERE name IN ('reading_added', 'reading_changed', 'reading_deleted', 'report_viewed',
       'csv_exported') AND at >= ${PERIOD_START}
     GROUP BY name, detail ORDER BY name, detail`,
    [config.timeZone, days]
  );
  return rows;
}

// People in groups by the week they joined (Monday first), and for each week after their joining
// how many of them came. A week is shown only when it is over for the whole group: the last one of
// the group joined 6 days after its Monday, and week n ends 7n + 6 days after joining.
async function countRetention() {
  const { rows } = await pool.query(
    `WITH people AS (
       SELECT id, (created_at AT TIME ZONE $1)::date AS joined FROM users
       WHERE role = 'USER' AND ${agreedSql()}
         AND created_at >= (SELECT min(at) FROM events WHERE kind = 'usage')
     ), used AS (
       SELECT DISTINCT user_id, (at AT TIME ZONE $1)::date AS day FROM events WHERE kind = 'usage'
     ), weeks AS (
       SELECT id, joined, date_trunc('week', joined)::date AS week FROM people
       WHERE joined >= date_trunc('week', now() AT TIME ZONE $1)::date - 7 * ($2::int - 1)
     )
     SELECT to_char(w.week, 'YYYY-MM-DD') AS week, n::int AS n, count(*)::int AS people,
       (count(*) FILTER (WHERE EXISTS (SELECT 1 FROM used WHERE used.user_id = w.id
         AND used.day - w.joined BETWEEN 7 * n AND 7 * n + 6)))::int AS active,
       w.week + 6 + 7 * n + 6 < (now() AT TIME ZONE $1)::date AS "isOver"
     FROM weeks w CROSS JOIN generate_series(0, $2::int - 1) AS n
     GROUP BY w.week, n ORDER BY w.week, n`,
    [config.timeZone, WEEKS]
  );
  return rows;
}

// One row for each group. A week that is not over yet is null.
function toGroups(rows) {
  const groups = new Map();
  for (const { week, n, people, active, isOver } of rows) {
    if (!groups.has(week)) groups.set(week, { week, people, weeks: [] });
    groups.get(week).weeks[n] = isOver ? active : null;
  }
  return [...groups.values()];
}

export async function readFeatures(days) {
  const [adoption, actions, retention] = await Promise.all([
    countAdoption(days),
    countActions(days),
    countRetention(),
  ]);
  return { adoption, actions, retention: toGroups(retention) };
}
