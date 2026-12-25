import { pool } from '../../db.js';
import { HttpError } from '../../utils/httpError.js';
import { hashRecoveryCode } from '../../utils/recoveryCodes.js';
import { unseal } from '../../utils/secretBox.js';
import { findStep } from '../../utils/totp.js';
import { isRightPassword } from '../users.js';

const TRIES = 5;
const LOCK_MINUTES = 15;
// One message for every reason, so that a guess learns nothing.
const WRONG = 'The password or the code is wrong.';

// Counted before anything is compared, and in the database: neither a restart nor many requests
// at the same moment give more tries. Password and code are one try together.
async function countTry(userId) {
  const { rows } = await pool.query(
    `UPDATE owner_login SET
       tries = CASE WHEN tried_at > now() - $3 * interval '1 minute' THEN tries + 1 ELSE 1 END,
       tried_at = now()
     WHERE user_id = $1 AND (tries < $2 OR tried_at <= now() - $3 * interval '1 minute')
     RETURNING totp_secret`,
    [userId, TRIES, LOCK_MINUTES]
  );
  if (!rows[0]) throw new HttpError(429, 'Too many attempts. Please try again in a few minutes.');
  return rows[0].totp_secret;
}

function findAppStep(sealed, code) {
  try {
    return findStep(unseal(sealed), code);
  } catch {
    // JWT_SECRET has changed since the phone was set up. A recovery code still works.
    console.error('The owner\'s key cannot be opened. Run npm run owner, "new phone".');
    return undefined;
  }
}

// Each code works once. Says which kind it was, or nothing when it is wrong or used.
async function useCode(userId, sealed, code) {
  const step = findAppStep(sealed, code);
  if (step !== undefined) {
    const { rowCount } = await pool.query(
      'UPDATE owner_login SET last_step = $2, tries = 0 WHERE user_id = $1 AND last_step < $2',
      [userId, step]
    );
    return rowCount === 1 ? 'code' : undefined;
  }
  const { rowCount } = await pool.query(
    `UPDATE owner_login SET recovery_hashes = array_remove(recovery_hashes, $2), tries = 0
     WHERE user_id = $1 AND $2 = ANY (recovery_hashes)`,
    [userId, hashRecoveryCode(code)]
  );
  return rowCount === 1 ? 'recovery_code' : undefined;
}

async function isOwnersPassword(userId, password) {
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  return isRightPassword(password, rows[0]?.password_hash);
}

const asText = (value) => (typeof value === 'string' ? value : '');

async function acceptCode(userId, sealed, code, message) {
  const kind = await useCode(userId, sealed, asText(code).replace(/\s/g, ''));
  if (!kind) throw new HttpError(400, message);
  return kind;
}

// To open the console. A wrong password uses up no code.
export async function checkSecondStep(userId, { password, code }) {
  const sealed = await countTry(userId);
  if (!(await isOwnersPassword(userId, asText(password)))) throw new HttpError(400, WRONG);
  return acceptCode(userId, sealed, code, WRONG);
}

// To confirm, in an open console, that it is still the owner at the keyboard.
export async function checkFreshCode(userId, { code }) {
  return acceptCode(userId, await countTry(userId), code, 'That code is wrong or was used already.');
}
