import { pool } from '../db.js';

// How many requests each address had and how long they took, and where the server failed. Summed
// in memory and written together, like the events. Never a value, an id or an error's message.
const MOST_ERRORS = 100;

let numbers = new Map();
let errors = new Map();
// What the last login check saw. Without an owner nobody can look, so nothing is counted.
let ownerState;

export function noteOwner(hasOwner) {
  ownerState = hasOwner;
}

export function resetRequestLog() {
  numbers = new Map();
  errors = new Map();
  ownerState = undefined;
}

export function noteRequest(route, status, ms) {
  if (ownerState === false) return;
  const hour = new Date().toISOString().slice(0, 13) + ':00:00Z';
  const key = `${hour} ${route}`;
  const row = numbers.get(key) ?? {
    hour,
    route,
    requests: 0,
    refused: 0,
    failures: 0,
    under_100: 0,
    under_300: 0,
    under_1000: 0,
  };
  row.requests += 1;
  if (status >= 500) row.failures += 1;
  else if (status >= 400) row.refused += 1;
  if (ms < 100) row.under_100 += 1;
  if (ms < 300) row.under_300 += 1;
  if (ms < 1000) row.under_1000 += 1;
  numbers.set(key, row);
}

// The file and line of our own code where it happened, such as "services/readings.js:42".
function findPlace(stack = '') {
  return stack.match(/\/server\/src\/([\w/]+\.js:\d+)/)?.[1] ?? 'outside our code';
}

export function noteServerError(route, error) {
  if (ownerState === false) return;
  const type = /^\w{1,60}$/.test(error?.constructor?.name) ? error.constructor.name : 'Error';
  const place = findPlace(error?.stack);
  const key = `${route} ${type} ${place}`;
  if (!errors.has(key) && errors.size >= MOST_ERRORS) return;
  const times = (errors.get(key)?.times ?? 0) + 1;
  errors.set(key, { route, type, place, times });
}

const HAS_OWNER = "EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN')";
const SUMS = ['requests', 'refused', 'failures', 'under_100', 'under_300', 'under_1000'];

function writeNumbers(rows) {
  return pool.query(
    `INSERT INTO request_stats AS old (hour, route, ${SUMS})
     SELECT hour, route, ${SUMS}
     FROM jsonb_to_recordset($1) AS e(hour timestamptz, route text,
       ${SUMS.map((name) => `${name} int`)})
     WHERE ${HAS_OWNER}
     ON CONFLICT (hour, route) DO UPDATE SET
       ${SUMS.map((name) => `${name} = old.${name} + excluded.${name}`)}`,
    [JSON.stringify(rows)]
  );
}

function writeErrors(rows) {
  return pool.query(
    `INSERT INTO server_errors AS old (route, type, place, times)
     SELECT route, type, place, times
     FROM jsonb_to_recordset($1) AS e(route text, type text, place text, times int)
     WHERE ${HAS_OWNER}
     ON CONFLICT (route, type, place) DO UPDATE SET
       last_at = now(), times = old.times + excluded.times`,
    [JSON.stringify(rows)]
  );
}

export async function writeRequests() {
  const writes = [];
  if (numbers.size > 0) writes.push(writeNumbers([...numbers.values()]));
  if (errors.size > 0) writes.push(writeErrors([...errors.values()]));
  numbers = new Map();
  errors = new Map();
  try {
    await Promise.all(writes);
  } catch (error) {
    console.error('Request numbers were not written:', error.message);
  }
}
