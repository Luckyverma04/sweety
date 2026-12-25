import { config } from '../config.js';
import { pool } from '../db.js';
import { ACCOUNT_DAYS, USAGE_DAYS } from '../utils/retention.js';

// What the privacy page needs to know to say the truth about this server.
export async function readPrivacy() {
  const { rows } = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS collects"
  );
  return {
    isCollecting: rows[0].collects,
    usageDays: USAGE_DAYS,
    accountDays: ACCOUNT_DAYS,
    sendsEmails: config.isEmailOn,
    contact: config.privacyContact,
  };
}
