import { pool } from '../../db.js';
import { PAGE_SIZE, toPage } from '../../utils/adminQuery.js';
import { HttpError } from '../../utils/httpError.js';
import { shortEmail } from '../../utils/shortEmail.js';
import { agreedSql } from '../../utils/usageConsent.js';

// The owner's view of the accounts. It reads who has an account and never what is in the diary.
// Every query has role = 'USER', so the owner cannot act on their own account by mistake.

const COLUMNS = `u.id, u.name, u.email, u.created_at AS "createdAt",
  (SELECT max(seen_at) FROM logins l WHERE l.user_id = u.id) AS "lastActiveAt",
  CASE WHEN u.disabled_at IS NULL THEN 'active' ELSE 'disabled' END AS status,
  CASE WHEN u.shares_usage IS NULL THEN 'not asked' WHEN NOT u.shares_usage THEN 'no'
    WHEN ${agreedSql('u.')} THEN 'yes' ELSE 'asked again' END AS "sharesUsage"`;

const ORDERS = {
  newest: 'u.id DESC',
  oldest: 'u.id',
  name: 'lower(u.name), u.id',
  last_active: '"lastActiveAt" DESC NULLS LAST, u.id DESC',
};

const shorten = (user) => ({ ...user, email: shortEmail(user.email) });

const notFound = () => new HttpError(404, 'This person does not exist.');

// position() and not LIKE, so % and _ in a search are ordinary characters. An address is found
// only when it is typed in full.
export async function listUsers({ search, status, sort, skip }) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM users u
     WHERE u.role = 'USER'
       AND ($1 = '' OR u.email = lower($1) OR position(lower($1) in lower(u.name)) > 0)
       AND ($2 <> 'active' OR u.disabled_at IS NULL)
       AND ($2 <> 'disabled' OR u.disabled_at IS NOT NULL)
     ORDER BY ${Object.hasOwn(ORDERS, sort) ? ORDERS[sort] : ORDERS.newest}
     LIMIT $3 OFFSET $4`,
    [search, status, PAGE_SIZE + 1, skip]
  );
  return toPage(rows.map(shorten), 'users');
}

// People who registered and have not entered the code from the email yet.
export async function countWaiting() {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS waiting FROM registrations
     WHERE created_at > now() - interval '1 day'`
  );
  return rows[0].waiting;
}

export async function findUser(id) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM users u WHERE u.id = $1 AND u.role = 'USER'`,
    [id]
  );
  if (!rows[0]) throw notFound();
  return shorten(rows[0]);
}

// One statement for the action and its line in the audit log, so neither exists without the other.
async function changeUser(id, action, change) {
  const { rowCount } = await pool.query(
    `WITH done AS (${change} WHERE id = $1 AND role = 'USER' RETURNING id)
     INSERT INTO audit_log (action, user_id) SELECT $2, id FROM done`,
    [id, action]
  );
  if (rowCount === 0) throw notFound();
}

// A new password_version ends every login, also those that are not in the list.
export function endAllSessions(id) {
  return changeUser(id, 'sessions_ended', 'UPDATE users SET password_version = password_version + 1');
}

export function disableUser(id) {
  return changeUser(
    id,
    'user_disabled',
    `UPDATE users SET disabled_at = COALESCE(disabled_at, now()),
       password_version = password_version + 1`
  );
}

export function enableUser(id) {
  return changeUser(id, 'user_enabled', 'UPDATE users SET disabled_at = NULL');
}

export async function showEmail(id) {
  const { rows } = await pool.query(
    `WITH done AS (SELECT id, email FROM users WHERE id = $1 AND role = 'USER'),
       line AS (INSERT INTO audit_log (action, user_id) SELECT 'email_shown', id FROM done)
     SELECT email FROM done`,
    [id]
  );
  if (!rows[0]) throw notFound();
  return rows[0].email;
}
