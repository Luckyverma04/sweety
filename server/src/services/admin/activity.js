import { config } from '../../config.js';
import { pool } from '../../db.js';
import { PAGE_SIZE, PERIOD_START, toPage } from '../../utils/adminQuery.js';
import { findUser } from './users.js';

// What people did, newest first. userId 0 is everyone. before is the id of the oldest entry that
// the page shows already: ids grow with time, so it says where to go on.
export async function listEvents({ userId, kind, device, days, before }) {
  const { rows } = await pool.query(
    `SELECT e.id::int, e.at, e.kind, e.name, e.detail, e.user_id AS "userId", u.name AS "userName",
       u.role = 'OWNER_ADMIN' AS "isOwner",
       e.browser, e.system, e.device
     FROM events e LEFT JOIN users u ON u.id = e.user_id
     WHERE e.at >= ${PERIOD_START}
       AND ($3 = 0 OR e.user_id = $3)
       AND ($4 = '' OR e.kind = $4)
       AND ($5 = '' OR e.device = $5)
       AND e.id < $6
     ORDER BY e.id DESC LIMIT $7`,
    [config.timeZone, days, userId, kind, device, before, PAGE_SIZE + 1]
  );
  return toPage(rows, 'events');
}

// Looking at what one person did is written into the audit log, once an hour for each person.
export async function openActivity(userId) {
  const user = await findUser(userId);
  await pool.query(
    `INSERT INTO audit_log (action, user_id)
     SELECT 'activity_opened', $1::int WHERE NOT EXISTS (
       SELECT 1 FROM audit_log WHERE action = 'activity_opened' AND user_id = $1
         AND at > now() - interval '1 hour')`,
    [user.id]
  );
  return user;
}
