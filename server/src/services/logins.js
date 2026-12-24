import { pool } from '../db.js';

// Finds nobody when the login was cancelled, or when its user was deleted.
export async function findLoggedInUser({ userId, loginId }) {
  const { rows } = await pool.query(
    `SELECT id FROM users
     WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM cancelled_logins WHERE login_id = $2)`,
    [userId, loginId]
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
