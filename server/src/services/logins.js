import { pool } from '../db.js';
import { describeDevice } from '../utils/describeDevice.js';
import { STORED_SETTINGS } from './settings.js';

// Finds nobody when the login was cancelled, or when its user was deleted, disabled or has a new
// password.
export async function findLoggedInUser({ userId, passwordVersion, loginId }) {
  const { rows } = await pool.query(
    `SELECT id, name, email, role, shares_usage AS "sharesUsage", usage_version AS "usageVersion",
       time_zone AS "timeZone",
       email_confirmed_at IS NOT NULL AS "isEmailConfirmed",
       (SELECT slots FROM reminder_settings s WHERE s.user_id = users.id AND s.is_on)
         AS "reminderSlots",
       EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS "hasOwner",
       ${STORED_SETTINGS} AS settings
     FROM users
     WHERE id = $1 AND password_version = $2 AND disabled_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM cancelled_logins WHERE login_id = $3)`,
    [userId, passwordVersion, loginId]
  );
  return rows[0];
}

// Says if there is an owner, and nothing when the login was cancelled already.
export async function cancelLogin({ loginId, expiresAt }) {
  // An expired token is refused anyway, so the table keeps at most 7 days of log outs.
  await pool.query('DELETE FROM cancelled_logins WHERE expires_at < now()');
  // Two tabs can log out at the same moment.
  const { rows } = await pool.query(
    `INSERT INTO cancelled_logins (login_id, expires_at) VALUES ($1, to_timestamp($2))
     ON CONFLICT DO NOTHING
     RETURNING EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS "hasOwner"`,
    [loginId, expiresAt]
  );
  return rows[0];
}

// Notes a new login for the owner's list. Only called when there is an owner. The list decides
// nothing, so a login that cannot be noted is still a login.
export async function rememberLogin({ loginId, userId, passwordVersion, expiresAt }, userAgent) {
  const { browser, system, device } = describeDevice(userAgent);
  try {
    await pool.query(
      `WITH expired AS (DELETE FROM logins WHERE expires_at < now())
       INSERT INTO logins (login_id, user_id, password_version, expires_at, browser, system, device)
       VALUES ($1, $2, $3, to_timestamp($4), $5, $6, $7)`,
      [loginId, userId, passwordVersion, expiresAt, browser, system, device]
    );
  } catch (error) {
    console.error('A login is not in the list:', error.message);
  }
}
