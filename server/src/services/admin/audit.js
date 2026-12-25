import { pool } from '../../db.js';

// What the owner did. An action on a user writes its line in the same statement instead, so that
// neither exists without the other.
export async function writeAudit(db, action, userId, detail = null) {
  await (db ?? pool).query('INSERT INTO audit_log (action, user_id, detail) VALUES ($1, $2, $3)', [
    action,
    userId,
    detail,
  ]);
}
