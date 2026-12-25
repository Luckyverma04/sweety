import { pool } from '../../db.js';
import { PAGE_SIZE, toPage } from '../../utils/adminQuery.js';
import { HttpError } from '../../utils/httpError.js';
import { shortEmail } from '../../utils/shortEmail.js';

// Who is logged in: the noted logins that the login check would still accept. userId 0 is everyone.
export async function listSessions({ userId, skip }) {
  const { rows } = await pool.query(
    `SELECT l.login_id AS id, l.user_id AS "userId", u.name, u.email,
       l.started_at AS "startedAt", l.seen_at AS "seenAt", l.browser, l.system, l.device
     FROM logins l JOIN users u ON u.id = l.user_id
     WHERE u.role = 'USER' AND l.password_version = u.password_version AND l.expires_at > now()
       AND NOT EXISTS (SELECT 1 FROM cancelled_logins c WHERE c.login_id = l.login_id)
       AND ($1 = 0 OR l.user_id = $1)
     ORDER BY l.started_at DESC, l.login_id
     LIMIT $2 OFFSET $3`,
    [userId, PAGE_SIZE + 1, skip]
  );
  const sessions = rows.map((row) => ({ ...row, email: shortEmail(row.email) }));
  return toPage(sessions, 'sessions');
}

// The same as when the person logs out there, with its line in the audit log.
export async function endSession(loginId) {
  const { rowCount } = await pool.query(
    `WITH found AS (
       SELECT l.login_id, l.user_id, l.expires_at FROM logins l JOIN users u ON u.id = l.user_id
       WHERE l.login_id = $1 AND u.role = 'USER'
     ), done AS (
       INSERT INTO cancelled_logins (login_id, expires_at)
       SELECT login_id, expires_at FROM found
       ON CONFLICT DO NOTHING RETURNING login_id
     )
     INSERT INTO audit_log (action, user_id)
     SELECT 'session_ended', found.user_id FROM done JOIN found USING (login_id)`,
    [loginId]
  );
  if (rowCount === 0) throw new HttpError(404, 'This session does not exist.');
}
