import { config } from '../../config.js';
import { pool } from '../../db.js';
import { describeJourney, MOST_ENTRIES } from '../../utils/journey.js';
import { readSettings } from '../settings.js';
import { openActivity } from './activity.js';

const VISITS = 20;

// The newest entries of one person from the day before the range to the day after, oldest first.
// One more than is counted is read, to know if there are more.
async function readEntries(userId, { from, to }) {
  const { rows } = await pool.query(
    `SELECT id::int, (extract(epoch FROM at) * 1000)::float8 AS at, name, detail, browser, system,
       device, to_char(at AT TIME ZONE $4, 'YYYY-MM-DD') AS day
     FROM events
     WHERE user_id = $1
       AND at >= ($2::date - 1)::timestamp AT TIME ZONE $4
       AND at < ($3::date + 2)::timestamp AT TIME ZONE $4
     ORDER BY events.at DESC, events.id DESC
     LIMIT $5`,
    [userId, from, to, config.timeZone, MOST_ENTRIES + 1]
  );
  return rows.reverse();
}

async function readFirstEntryAt(userId) {
  const { rows } = await pool.query(
    `SELECT (extract(epoch FROM min(at)) * 1000)::float8 AS at FROM events
     WHERE user_id = $1 AND name <> 'login_failed'`,
    [userId]
  );
  return rows[0].at;
}

// What one person did from one day to another, visit by visit. Everything but the visits covers the
// whole range. The visits come in pages: before is the id of the oldest one that is shown already.
export async function readJourney(userId, { from, to, before }) {
  const user = await openActivity(userId);
  const [entries, firstEntryAt, settings] = await Promise.all([
    readEntries(user.id, { from, to }),
    readFirstEntryAt(user.id),
    readSettings(),
  ]);
  // Cut only when entries of the range itself are missing, not just of the day before it.
  const isCut = entries.length > MOST_ENTRIES && entries[0].day >= from;
  const range = { from, to, firstEntryAt, isCut };
  const { visits, ...journey } = describeJourney(entries, range);
  const older = before ? visits.filter((visit) => visit.id < before) : visits;
  return {
    from,
    to,
    // Whether usage is added for this person now. Security entries are there either way.
    usage: {
      answer: user.sharesUsage,
      isCollected: user.sharesUsage === 'yes' && settings.countUsage,
    },
    isCut,
    ...journey,
    visits: older.slice(0, VISITS),
    hasMore: older.length > VISITS,
  };
}
