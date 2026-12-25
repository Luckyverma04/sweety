import { pool } from '../../db.js';
import { PAGE_SIZE, toPage } from '../../utils/adminQuery.js';
import { HttpError } from '../../utils/httpError.js';

export async function countOpenFeedback() {
  const { rows } = await pool.query(
    'SELECT count(*)::int AS open FROM feedback WHERE NOT is_done'
  );
  return rows[0].open;
}

// The newest first. status is 'open', or nothing for all.
export async function listFeedback({ status, before }) {
  const { rows } = await pool.query(
    `SELECT f.id, f.at, f.topic, f.message, f.is_done AS "isDone", f.user_id AS "userId", u.name
     FROM feedback f JOIN users u ON u.id = f.user_id
     WHERE ($1 <> 'open' OR NOT f.is_done) AND f.id < $2::bigint
     ORDER BY f.id DESC LIMIT $3`,
    [status, before, PAGE_SIZE + 1]
  );
  return { ...toPage(rows, 'messages'), open: await countOpenFeedback() };
}

export async function markFeedback(id, isDone) {
  const { rowCount } = await pool.query(
    `WITH done AS (UPDATE feedback SET is_done = $2 WHERE id = $1 RETURNING user_id)
     INSERT INTO audit_log (action, user_id, detail) SELECT 'feedback_marked', user_id, $3 FROM done`,
    [id, isDone, isDone ? 'done' : 'open']
  );
  if (rowCount === 0) throw new HttpError(404, 'This message does not exist.');
}
