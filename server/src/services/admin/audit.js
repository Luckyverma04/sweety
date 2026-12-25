import { pool } from '../../db.js';
import { PAGE_SIZE, toPage } from '../../utils/adminQuery.js';

// What the owner did. An action on a user writes its line in the same statement instead, so that
// neither exists without the other.
export async function writeAudit(db, action, userId, detail = null) {
  await (db ?? pool).query('INSERT INTO audit_log (action, user_id, detail) VALUES ($1, $2, $3)', [
    action,
    userId,
    detail,
  ]);
}

// The newest first. before is the id of the oldest line that the page shows already.
export async function listAudit(before) {
  const { rows } = await pool.query(
    `SELECT a.id::int, a.at, a.action, a.detail, a.user_id AS "userId", u.name
     FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
     WHERE a.id < $1 ORDER BY a.id DESC LIMIT $2`,
    [before, PAGE_SIZE + 1]
  );
  return toPage(rows, 'entries');
}
