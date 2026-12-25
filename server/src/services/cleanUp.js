import { pool } from '../db.js';
import { deleteOldCodes } from './emailCodes.js';
import { checkSizeAgain } from './record.js';
import { deleteOldRegistrations } from './registrations.js';
import { readSettings } from './settings.js';

let lastCleanUpAt = null;

export const getLastCleanUp = () => lastCleanUpAt;

// Deletes what has been kept long enough, as the settings say. The audit log is kept.
export async function cleanUp() {
  try {
    const { usageDays, accountDays } = await readSettings();
    await pool.query(
      `DELETE FROM events
       WHERE at < now() - make_interval(days => CASE kind WHEN 'usage' THEN $1::int ELSE $2::int END)`,
      [usageDays, accountDays]
    );
    await pool.query('DELETE FROM email_log WHERE at < now() - make_interval(days => $1)', [
      usageDays,
    ]);
    await pool.query('DELETE FROM request_stats WHERE hour < now() - make_interval(days => $1)', [
      usageDays,
    ]);
    await pool.query('DELETE FROM server_errors WHERE last_at < now() - make_interval(days => $1)', [
      usageDays,
    ]);
    await pool.query('DELETE FROM feedback WHERE at < now() - make_interval(days => $1)', [
      accountDays,
    ]);
    await pool.query('DELETE FROM logins WHERE expires_at < now()');
    await pool.query("DELETE FROM reminders WHERE created_at < now() - interval '30 days'");
    // Also without an owner: these are the accounts that were never confirmed.
    await deleteOldRegistrations();
    await deleteOldCodes();
    lastCleanUpAt = new Date();
    checkSizeAgain();
    return true;
  } catch (error) {
    console.error('Old data was not deleted:', error.message);
    return false;
  }
}
