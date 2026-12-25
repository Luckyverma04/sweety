import { pool } from '../db.js';

// Finds nobody when the login was cancelled, or when its user was deleted, disabled or has a new
// password.
export async function findLoggedInUser({ userId, passwordVersion, loginId }) {
  const { rows } = await pool.query(
    `SELECT id, name, email, role FROM users
     WHERE id = $1 AND password_version = $2 AND disabled_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM cancelled_logins WHERE login_id = $3)`,
    [userId, passwordVersion, loginId]
  );
  return rows[0];
}

export async function cancelLogin({ loginId, expiresAt }) {
  // An expired token is refused anyway, so the table keeps at most 7 days of log outs.
  await pool.query('DELETE FROM cancelled_logins WHERE expires_at < now()');
  // Two tabs can log out at the same moment.
  await pool.query(
    `INSERT INTO cancelled_logins (login_id, expires_at) VALUES ($1, to_timestamp($2))
     ON CONFLICT DO NOTHING`,
    [loginId, expiresAt]
  );
}
