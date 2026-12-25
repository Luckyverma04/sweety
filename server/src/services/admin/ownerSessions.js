import { createHash, randomBytes } from 'node:crypto';
import { pool } from '../../db.js';

// A session ends after this long without use, and after this long at the latest.
const IDLE_MINUTES = 15;
export const SESSION_HOURS = 4;
// An action needs a code that is at most this old.
const FRESH_MINUTES = 10;

const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

const CONFIRMED_UNTIL = `confirmed_at + ${FRESH_MINUTES} * interval '1 minute' AS "confirmedUntil"`;

// Returns the token for the cookie. Only its hash is stored.
export async function startOwnerSession(userId, loginId) {
  await pool.query(
    `DELETE FROM owner_sessions WHERE login_id = $1
       OR used_at < now() - $2 * interval '1 minute' OR started_at < now() - $3 * interval '1 hour'`,
    [loginId, IDLE_MINUTES, SESSION_HOURS]
  );
  const token = randomBytes(32).toString('base64url');
  const { rows } = await pool.query(
    `INSERT INTO owner_sessions (token_hash, user_id, login_id) VALUES ($1, $2, $3)
     RETURNING ${CONFIRMED_UNTIL}`,
    [hashToken(token), userId, loginId]
  );
  return { token, confirmedUntil: rows[0].confirmedUntil };
}

// Finds the session that is still open and belongs to this login, and notes that it was used.
export async function useOwnerSession(token, userId, loginId) {
  const { rows } = await pool.query(
    `UPDATE owner_sessions SET used_at = now()
     WHERE token_hash = $1 AND user_id = $2 AND login_id = $3
       AND used_at > now() - $4 * interval '1 minute'
       AND started_at > now() - $5 * interval '1 hour'
     RETURNING token_hash AS "tokenHash", ${CONFIRMED_UNTIL},
       confirmed_at > now() - $6 * interval '1 minute' AS "isFresh"`,
    [hashToken(token), userId, loginId, IDLE_MINUTES, SESSION_HOURS, FRESH_MINUTES]
  );
  return rows[0];
}

export async function confirmOwnerSession(tokenHash) {
  const { rows } = await pool.query(
    `UPDATE owner_sessions SET confirmed_at = now() WHERE token_hash = $1
     RETURNING ${CONFIRMED_UNTIL}`,
    [tokenHash]
  );
  return rows[0].confirmedUntil;
}

export async function endOwnerSession(tokenHash) {
  await pool.query('DELETE FROM owner_sessions WHERE token_hash = $1', [tokenHash]);
}
