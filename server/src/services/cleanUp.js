import { pool } from '../db.js';
import { ACCOUNT_DAYS, USAGE_DAYS } from '../utils/retention.js';
import { checkSizeAgain } from './record.js';

let lastCleanUpAt = null;

export const getLastCleanUp = () => lastCleanUpAt;

// Deletes what has been kept long enough. The audit log is kept.
export async function cleanUp() {
  try {
    await pool.query(
      `DELETE FROM events
       WHERE at < now() - make_interval(days => CASE kind WHEN 'usage' THEN $1::int ELSE $2::int END)`,
      [USAGE_DAYS, ACCOUNT_DAYS]
    );
    await pool.query('DELETE FROM email_log WHERE at < now() - make_interval(days => $1)', [
      USAGE_DAYS,
    ]);
    await pool.query('DELETE FROM request_stats WHERE hour < now() - make_interval(days => $1)', [
      USAGE_DAYS,
    ]);
    await pool.query('DELETE FROM server_errors WHERE last_at < now() - make_interval(days => $1)', [
      USAGE_DAYS,
    ]);
    await pool.query('DELETE FROM logins WHERE expires_at < now()');
    lastCleanUpAt = new Date();
    checkSizeAgain();
  } catch (error) {
    console.error('Old data was not deleted:', error.message);
  }
}
