import { config } from '../../config.js';
import { pool } from '../../db.js';
import { PERIOD_START } from '../../utils/adminQuery.js';

// The usage entries of a period, each with the number of its visit. Entries of one person with less
// than 30 minutes between them belong to one visit.
const VISITS = `
  WITH used AS (
    SELECT id, user_id, at, name, detail, browser, system, device,
      lag(at) OVER (PARTITION BY user_id ORDER BY at, id) AS before
    FROM events WHERE kind = 'usage' AND at >= ${PERIOD_START}
  ), visits AS (
    SELECT *, count(*) FILTER (WHERE before IS NULL OR at - before >= interval '30 minutes')
      OVER (PARTITION BY user_id ORDER BY at, id) AS visit
    FROM used
  )`;

async function query(sql, days) {
  const { rows } = await pool.query(sql, [config.timeZone, days]);
  return rows;
}

const countViews = (days) =>
  query(
    `SELECT detail AS page, count(*)::int AS views, count(DISTINCT user_id)::int AS people
     FROM events WHERE name = 'page_viewed' AND at >= ${PERIOD_START}
     GROUP BY detail ORDER BY views DESC, page`,
    days
  );

// The 10 most common ways from one page to the next within a visit.
const countSteps = (days) =>
  query(
    `${VISITS}, pages AS (
       SELECT detail AS "to", lag(detail) OVER (PARTITION BY user_id, visit ORDER BY at, id) AS "from"
       FROM visits WHERE name = 'page_viewed'
     )
     SELECT "from", "to", count(*)::int AS times FROM pages WHERE "from" <> "to"
     GROUP BY "from", "to" ORDER BY times DESC, "from", "to" LIMIT 10`,
    days
  );

// The usual length is the middle one (the median) of the visits with more than one entry.
async function measureVisits(days) {
  const [row] = await query(
    `${VISITS}, lengths AS (
       SELECT extract(epoch FROM max(at) - min(at)) AS seconds, count(*) AS entries
       FROM visits GROUP BY user_id, visit
     )
     SELECT count(*)::int AS visits,
       (count(*) FILTER (WHERE entries = 1))::int AS "ofOneAction",
       round(percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds)
         FILTER (WHERE entries > 1))::int AS "usualSeconds"
     FROM lengths`,
    days
  );
  return row;
}

// People for each browser, system and kind of device. One person can be in more than one row.
const countDevices = (days) =>
  query(
    `SELECT CASE WHEN grouping(browser) = 0 THEN 'browser'
         WHEN grouping(system) = 0 THEN 'system' ELSE 'device' END AS kind,
       COALESCE(browser, system, device) AS word, count(DISTINCT user_id)::int AS people
     FROM events WHERE kind = 'usage' AND at >= ${PERIOD_START}
     GROUP BY GROUPING SETS (browser, system, device) ORDER BY people DESC, word`,
    days
  );

// Everyone once, also who used more than one device.
async function countPeople(days) {
  const [row] = await query(
    `SELECT count(DISTINCT user_id)::int AS people
     FROM events WHERE kind = 'usage' AND at >= ${PERIOD_START}`,
    days
  );
  return row.people;
}

export async function readWebsite(days) {
  const [views, steps, visits, devices, people] = await Promise.all([
    countViews(days),
    countSteps(days),
    measureVisits(days),
    countDevices(days),
    countPeople(days),
  ]);
  return { views, steps, visits, devices, people };
}
