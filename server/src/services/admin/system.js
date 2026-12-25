import { readFileSync } from 'node:fs';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { config } from '../../config.js';
import { pool } from '../../db.js';
import { PERIOD_START } from '../../utils/adminQuery.js';
import { getLastCleanUp } from '../cleanUp.js';
import { getRecordingState } from '../record.js';

const { version } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url)));
const startedAt = new Date(Date.now() - process.uptime() * 1000);

// How late the server was at most in doing what was due, since it started.
const loop = monitorEventLoopDelay({ resolution: 20 });
loop.enable();

const toMb = (bytes) => Math.round(bytes / 1024 / 1024);

export async function readHealth() {
  const start = performance.now();
  await pool.query('SELECT 1');
  const databaseMs = Math.round(performance.now() - start);
  const { rows } = await pool.query(
    'SELECT pg_database_size(current_database()) AS bytes, current_setting($1) AS version',
    ['server_version']
  );
  return {
    upSince: startedAt,
    version,
    nodeVersion: process.versions.node,
    memoryMb: toMb(process.memoryUsage().rss),
    loopDelayMs: Math.round(loop.max / 1e6),
    databaseMs,
    databaseMb: toMb(Number(rows[0].bytes)),
    databaseVersion: rows[0].version.split(' ')[0],
    connections: { open: pool.totalCount, idle: pool.idleCount },
    isEmailOn: config.isEmailOn,
    lastCleanUpAt: getLastCleanUp(),
    notRecorded: getRecordingState().notRecorded,
  };
}

// The slowest first: the one with the smallest share of requests under 300 ms.
async function sumRoutes(days) {
  const { rows } = await pool.query(
    `SELECT route, sum(requests)::int AS requests, sum(refused)::int AS refused,
       sum(failures)::int AS failures, sum(under_100)::int AS "under100",
       sum(under_300)::int AS "under300", sum(under_1000)::int AS "under1000"
     FROM request_stats WHERE hour >= ${PERIOD_START}
     GROUP BY route
     ORDER BY sum(under_300)::float / sum(requests), sum(requests) DESC, route`,
    [config.timeZone, days]
  );
  return rows;
}

async function listErrors(days) {
  const { rows } = await pool.query(
    `SELECT route, type, place, times, last_at AS "lastAt" FROM server_errors
     WHERE last_at >= ${PERIOD_START} ORDER BY last_at DESC LIMIT 50`,
    [config.timeZone, days]
  );
  return rows;
}

async function countOpenings(days) {
  const { rows } = await pool.query(
    `SELECT detail, count(*)::int AS times FROM events
     WHERE name = 'app_opened' AND at >= ${PERIOD_START} GROUP BY detail`,
    [config.timeZone, days]
  );
  return rows;
}

export async function readPerformance(days) {
  const [routes, errors, openings] = await Promise.all([
    sumRoutes(days),
    listErrors(days),
    countOpenings(days),
  ]);
  return { routes, errors, openings };
}
