import bcrypt from 'bcrypt';
import { inTransaction, pool } from '../db.js';
import { hashRecoveryCode } from '../utils/recoveryCodes.js';
import { seal } from '../utils/secretBox.js';
import { writeAudit } from './admin/audit.js';
import { BCRYPT_COST } from './users.js';

// Making, changing and removing the owner. Only db/owner.js uses this: no route does.

export async function findOwner() {
  const { rows } = await pool.query(
    "SELECT id, name, email FROM users WHERE role = 'OWNER_ADMIN'"
  );
  return rows[0];
}

export async function findAccount(email) {
  const { rows } = await pool.query(
    'SELECT id, name, email, created_at AS "createdAt" FROM users WHERE email = $1',
    [email]
  );
  return rows[0];
}

export async function countDisabled() {
  const { rows } = await pool.query(
    'SELECT count(*)::int AS accounts FROM users WHERE disabled_at IS NOT NULL'
  );
  return rows[0].accounts;
}

function endOwnerSessions(client, userId) {
  return client.query('DELETE FROM owner_sessions WHERE user_id = $1', [userId]);
}

// secondStep: the key of the phone app, the step of the code that proved it, and recovery codes.
async function saveSecondStep(client, userId, { key, step, recoveryCodes }) {
  await client.query(
    `INSERT INTO owner_login (user_id, totp_secret, last_step, recovery_hashes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       totp_secret = excluded.totp_secret, last_step = excluded.last_step,
       recovery_hashes = excluded.recovery_hashes, tries = 0, tried_at = NULL`,
    [userId, seal(key), step, recoveryCodes.map(hashRecoveryCode)]
  );
  await endOwnerSessions(client, userId);
}

// An address that has an account keeps its diary and its name. It gets the new password, and all
// its logins end: a stranger may have registered the address first.
async function makeOwner(client, { email, name, password, secondStep }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'OWNER_ADMIN')
     ON CONFLICT (email) DO UPDATE SET
       password_hash = excluded.password_hash, password_version = users.password_version + 1,
       role = 'OWNER_ADMIN', disabled_at = NULL
     RETURNING id`,
    [name, email, passwordHash]
  );
  await client.query('DELETE FROM registrations WHERE email = $1', [email]);
  // The owner's own use is never counted, also not from before.
  await client.query("DELETE FROM events WHERE user_id = $1 AND kind = 'usage'", [rows[0].id]);
  await saveSecondStep(client, rows[0].id, secondStep);
  return rows[0].id;
}

export function createOwner(details) {
  return inTransaction(async (client) => {
    await writeAudit(client, 'owner_created', await makeOwner(client, details));
  });
}

export function moveOwner(oldOwnerId, details) {
  return inTransaction(async (client) => {
    // First, because the database allows one owner at a time.
    await client.query(
      "UPDATE users SET role = 'USER', password_version = password_version + 1 WHERE id = $1",
      [oldOwnerId]
    );
    await client.query('DELETE FROM owner_login WHERE user_id = $1', [oldOwnerId]);
    await endOwnerSessions(client, oldOwnerId);
    await writeAudit(client, 'owner_moved', await makeOwner(client, details));
  });
}

export function changeSecondStep(ownerId, secondStep) {
  return inTransaction(async (client) => {
    await saveSecondStep(client, ownerId, secondStep);
    await writeAudit(client, 'owner_new_phone', ownerId);
  });
}

export function changeOwnerPassword(ownerId, password) {
  return inTransaction(async (client) => {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    await client.query(
      'UPDATE users SET password_hash = $2, password_version = password_version + 1 WHERE id = $1',
      [ownerId, passwordHash]
    );
    await client.query('UPDATE owner_login SET tries = 0, tried_at = NULL WHERE user_id = $1', [
      ownerId,
    ]);
    await endOwnerSessions(client, ownerId);
    await writeAudit(client, 'owner_new_password', ownerId);
  });
}

// Without an owner nothing is left that only the owner could undo or see: nobody stays disabled,
// and the list of logins and the events go.
export function removeOwner(ownerId) {
  return inTransaction(async (client) => {
    await client.query("UPDATE users SET role = 'USER' WHERE id = $1", [ownerId]);
    await client.query('UPDATE users SET disabled_at = NULL WHERE disabled_at IS NOT NULL');
    await client.query('DELETE FROM owner_login');
    await client.query('DELETE FROM owner_sessions');
    await client.query('DELETE FROM logins');
    // Nothing is collected without an owner, so nothing collected stays either.
    await client.query('DELETE FROM events');
    await client.query('DELETE FROM email_log');
    await client.query('DELETE FROM request_stats');
    await client.query('DELETE FROM server_errors');
    // Otherwise a closed registration could never be opened again.
    await client.query('DELETE FROM app_settings');
    await client.query('DELETE FROM feedback');
    await writeAudit(client, 'owner_removed', ownerId);
  });
}
