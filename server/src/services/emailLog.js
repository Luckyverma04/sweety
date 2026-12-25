import { pool } from '../db.js';

// What came of each email: never the address or the code. Noted in memory and written together,
// like the events.
const MOST = 1000;
let waiting = [];

export function resetEmailLog() {
  waiting = [];
}

// reason is Brevo's short code. Anything else than a plain word is left out.
export function noteEmail(purpose, result, reason, tookMs) {
  if (!purpose || waiting.length >= MOST) return;
  waiting.push({
    at: new Date().toISOString(),
    purpose,
    result,
    reason: /^[a-z_]{1,60}$/.test(reason) ? reason : null,
    took_ms: tookMs,
  });
}

export async function writeEmails() {
  if (waiting.length === 0) return;
  const emails = waiting;
  waiting = [];
  try {
    await pool.query(
      `INSERT INTO email_log (at, purpose, result, reason, took_ms)
       SELECT at, purpose, result, reason, took_ms
       FROM jsonb_to_recordset($1) AS e(at timestamptz, purpose text, result text, reason text,
         took_ms int)
       WHERE EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN')`,
      [JSON.stringify(emails)]
    );
  } catch (error) {
    console.error('Notes about emails were not written:', error.message);
  }
}
