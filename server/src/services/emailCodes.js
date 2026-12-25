import { createHmac, hkdfSync, randomInt } from 'node:crypto';
import { config } from '../config.js';
import { pool } from '../db.js';
import { HttpError } from '../utils/httpError.js';

// After this many emails to one address, the next one has to wait an hour. So nobody can fill the
// inbox of someone else, and someone who guesses gets only a few codes.
const EMAILS_BEFORE_LONG_WAIT = 5;

// A key for this purpose only, made from JWT_SECRET. There are only a million codes, so without a
// key the hashes in a stolen database could be turned back into codes at once.
const CODE_KEY = Buffer.from(hkdfSync('sha256', config.jwtSecret, '', 'sweety email codes', 32));

const SECONDS_TO_WAIT = 'ceil(extract(epoch FROM next_email_at - now()))::int AS seconds';

function hashCode(email, purpose, code) {
  return createHmac('sha256', CODE_KEY).update(`${purpose}:${email}:${code}`).digest('hex');
}

// The wait must be kept for an hour after it ends, so that the count of emails is not lost.
export async function deleteOldCodes() {
  await pool.query(
    "DELETE FROM email_codes WHERE expires_at < now() AND next_email_at < now() - interval '1 hour'"
  );
}

async function readWait(email, purpose) {
  const { rows } = await pool.query(
    `SELECT ${SECONDS_TO_WAIT} FROM email_codes WHERE email = $1 AND purpose = $2`,
    [email, purpose]
  );
  return rows[0]?.seconds ?? 0;
}

// Makes a new code, which replaces the old one. During the wait it makes none, and code is missing.
export async function createCode(email, purpose) {
  await deleteOldCodes();
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  // One statement, so of two requests at the same moment only one gets a code.
  const { rows } = await pool.query(
    `INSERT INTO email_codes AS old (email, purpose, code_hash, expires_at, next_email_at)
     VALUES ($1, $2, $3, now() + $4 * interval '1 minute', now() + $5 * interval '1 second')
     ON CONFLICT (email, purpose) DO UPDATE SET
       code_hash = excluded.code_hash,
       expires_at = excluded.expires_at,
       attempts = 0,
       emails_sent = old.emails_sent + 1,
       next_email_at = CASE WHEN old.emails_sent + 1 < $6 THEN excluded.next_email_at
         ELSE now() + interval '1 hour' END
     WHERE old.next_email_at <= now()
     RETURNING ${SECONDS_TO_WAIT}`,
    [
      email,
      purpose,
      hashCode(email, purpose, code),
      config.codeMinutes,
      config.resendSeconds,
      EMAILS_BEFORE_LONG_WAIT,
    ]
  );
  if (rows[0]) return { code, resendInSeconds: rows[0].seconds };
  return { resendInSeconds: await readWait(email, purpose) };
}

// Accepts the right code once. One statement counts the attempt, compares, and empties the right
// code, so requests at the same moment get no extra attempts and cannot use one code twice.
export async function checkCode(email, purpose, code) {
  const { rows } = await pool.query(
    `UPDATE email_codes SET attempts = attempts + 1, code_hash = NULLIF(code_hash, $3)
     WHERE email = $1 AND purpose = $2
       AND code_hash IS NOT NULL AND expires_at > now() AND attempts < $4
     RETURNING code_hash IS NULL AS is_right`,
    [email, purpose, hashCode(email, purpose, code), config.codeAttempts]
  );
  // One message for every reason. Telling them apart would help only someone who guesses.
  if (!rows[0]?.is_right) {
    const message = 'This code is wrong or has expired. Check it, or send a new one.';
    throw new HttpError(400, message, 'code');
  }
}

// After an email that was not sent: the code is dead, and the next request may send one at once. The
// email still counts towards the wait of an hour.
export async function forgetCode(email, purpose) {
  await pool.query(
    'UPDATE email_codes SET code_hash = NULL, next_email_at = now() WHERE email = $1 AND purpose = $2',
    [email, purpose]
  );
}
