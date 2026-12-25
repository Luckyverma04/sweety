import { config } from '../config.js';
import { pool } from '../db.js';
import { readSettings } from './settings.js';

// What the privacy page needs to know to say the truth about this server.
export async function readPrivacy() {
  const { rows } = await pool.query(
    "SELECT EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS collects"
  );
  const { usageDays, accountDays, countUsage } = await readSettings();
  return {
    isCollecting: rows[0].collects,
    isCountingOn: countUsage,
    usageDays,
    accountDays,
    sendsEmails: config.isEmailOn,
    contact: config.privacyContact,
  };
}
