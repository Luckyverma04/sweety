import { pool } from '../db.js';
import { describeDevice } from '../utils/describeDevice.js';
import { EVENTS } from '../utils/eventList.js';
import { agreedSql, hasAgreed } from '../utils/usageConsent.js';
import { resetEmailLog, writeEmails } from './emailLog.js';
import { resetRequestLog, writeRequests } from './requestLog.js';
import { writeSeen } from './seenLogins.js';

// Events are noted in memory and written together now and then, so that no request waits for them
// or fails because of them. A server that is killed loses a few seconds of notes, which is all.

// Against flooding, in entries: what may wait to be written, and what is taken in 15 minutes.
export const LIMITS = {
  waiting: 1000,
  perPerson: 120,
  all: 5000,
  withoutPerson: 500,
  // Refused tries at the second step: enough to be seen, too few to push out other notes.
  refusedConsole: 20,
  // Above this size of the table no usage is added until old rows are deleted.
  tableBytes: 200 * 1024 * 1024,
};
const WINDOW = 15 * 60 * 1000;
const SIZE_CHECK_EVERY = 60 * 60 * 1000;

let waiting = [];
let counts = new Map();
let windowStartedAt = 0;
let notRecorded = 0;
let isFull = false;
let sizeCheckedAt = 0;
let writing = Promise.resolve();

export function getRecordingState() {
  return { notRecorded, isFull };
}

export function resetRecording() {
  waiting = [];
  counts = new Map();
  windowStartedAt = 0;
  notRecorded = 0;
  checkSizeAgain();
  resetEmailLog();
  resetRequestLog();
}

// After old rows were deleted.
export function checkSizeAgain() {
  isFull = false;
  sizeCheckedAt = 0;
}

export function forgetUsage(userId) {
  waiting = waiting.filter((event) => event.user_id !== userId || event.kind !== 'usage');
}

// One more for this name in the running 15 minutes. False once it has reached its limit.
function count(name, limit) {
  const counted = (counts.get(name) ?? 0) + 1;
  counts.set(name, counted);
  return counted <= limit;
}

// The limit per person is for usage, the one for entries without a person is for strangers.
function isTooMany(isUsage, userId, detail) {
  if (Date.now() - windowStartedAt > WINDOW) {
    windowStartedAt = Date.now();
    counts = new Map();
  }
  if (waiting.length >= LIMITS.waiting) return true;
  let isOwnFine = true;
  if (isUsage) isOwnFine = count(userId, LIMITS.perPerson);
  else if (detail === 'console') isOwnFine = count('console', LIMITS.refusedConsole);
  else if (!userId) isOwnFine = count('nobody', LIMITS.withoutPerson);
  return !(isOwnFine && count('all', LIMITS.all));
}

// Never throws and is never awaited. who is { id, hasOwner, role, sharesUsage, usageVersion }, as
// far as the request knows it. The database checks all of it again when the list is written.
export function record(req, name, { detail = null, who = req.user } = {}) {
  try {
    const event = EVENTS[name];
    if (!event || who?.hasOwner === false) return;
    if (event.details ? !event.details.includes(detail) : detail !== null) return;
    const isUsage = event.kind === 'usage';
    if (isUsage && !(who?.role === 'USER' && hasAgreed(who))) return;
    if (isUsage && who.settings?.countUsage === false) return;
    if ((isUsage && isFull) || isTooMany(isUsage, who?.id, detail)) {
      notRecorded += 1;
      return;
    }
    waiting.push({
      at: new Date().toISOString(),
      kind: event.kind,
      name,
      detail,
      user_id: who?.id ?? null,
      ...describeDevice(req.get('User-Agent')),
    });
  } catch (error) {
    console.error('An event was not noted:', error.message);
  }
}

async function checkSize() {
  if (Date.now() - sizeCheckedAt < SIZE_CHECK_EVERY) return;
  sizeCheckedAt = Date.now();
  const { rows } = await pool.query("SELECT pg_total_relation_size('events') AS bytes");
  isFull = Number(rows[0].bytes) > LIMITS.tableBytes;
}

// All rules in one statement: only with an owner, usage only of a user who says yes now, and nothing
// of an account that has been deleted meanwhile. The lock makes a "No" at the same moment wait, so
// that it deletes these rows too.
function insertEvents(events) {
  return pool.query(
      `WITH e AS (
       SELECT * FROM jsonb_to_recordset($1) AS e(at timestamptz, kind text, name text,
         detail text, user_id int, browser text, system text, device text)
     ), people AS (
       SELECT id, role, shares_usage, usage_version FROM users
       WHERE id IN (SELECT user_id FROM e) FOR SHARE
     )
     INSERT INTO events (at, kind, name, detail, user_id, browser, system, device)
     SELECT e.at, e.kind, e.name, e.detail, e.user_id, e.browser, e.system, e.device
     FROM e LEFT JOIN people u ON u.id = e.user_id
     WHERE EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN')
       AND (e.user_id IS NULL OR u.id IS NOT NULL)
       AND (e.kind = 'account' OR (${agreedSql('u.')} AND u.role = 'USER' AND NOT EXISTS (
         SELECT 1 FROM app_settings WHERE name = 'countUsage' AND value = 'false')))`,
    [JSON.stringify(events)]
  );
}

// The database refuses a whole batch for one row that breaks a rule of the table. Then each row is
// written by itself, in the same order, so that only the bad one is lost. Any other error ends it:
// a database that does not answer would only make each row wait in turn.
async function insertOneByOne(events) {
  for (const [index, event] of events.entries()) {
    try {
      await insertEvents([event]);
    } catch (error) {
      const isThisRowOnly = isBadRow(error);
      notRecorded += isThisRowOnly ? 1 : events.length - index;
      console.error('An event was not written:', error.message);
      if (!isThisRowOnly) return;
    }
  }
}

// Classes 22 and 23 of PostgreSQL: a value or a rule of the table, not the database itself.
const isBadRow = (error) => /^2[23]/.test(error.code);

async function writeEvents() {
  if (waiting.length === 0) return;
  const events = waiting;
  waiting = [];
  try {
    try {
      await insertEvents(events);
    } catch (error) {
      if (!isBadRow(error)) throw error;
      await insertOneByOne(events);
    }
  } catch (error) {
    // Not tried again: old notes are not worth the memory.
    notRecorded += events.length;
    console.error('Events were not written:', error.message);
  }
  // By itself: when only this fails, the events are written, or already counted as lost.
  await checkSize().catch((error) => {
    console.error('The size of the events table was not read:', error.message);
  });
}

// Writes what is waiting. One after the other, so that the last call ends after all writing.
export function flush() {
  writing = writing.then(async () => {
    await writeEvents();
    await writeSeen();
    await writeEmails();
    await writeRequests();
  });
  return writing;
}
