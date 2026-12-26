import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { inTransaction, pool, UNIQUE_VIOLATION } from '../db.js';
import { HttpError } from '../utils/httpError.js';
import { hasAgreed, USAGE_VERSION } from '../utils/usageConsent.js';
import { withStandards } from '../utils/settingList.js';
import { isTooLongForBcrypt } from '../utils/validateUser.js';
import { forgetUsage } from './record.js';

export const BCRYPT_COST = 10;
export const WRONG_LOGIN = 'Invalid email or password.';

// The hash of a password that nobody knows.
const NOBODYS_HASH = bcrypt.hashSync(randomUUID(), BCRYPT_COST);

// Also without a hash it compares, because a faster answer would tell that nobody uses the email.
export async function isRightPassword(password, hash = NOBODYS_HASH) {
  // Nobody can register a longer password, but bcrypt would accept it if its first 72 bytes match.
  return !isTooLongForBcrypt(password) && bcrypt.compare(password, hash);
}

// What /me says about counting: 'ask', 'on' or 'off', and for a yes to less than is counted now
// 'again'. Nothing without an owner, and nothing for the owner, whose own use is never counted.
export function getUsageChoice(user) {
  const { role, sharesUsage, hasOwner, settings } = user;
  if (!hasOwner || role !== 'USER') return undefined;
  // While counting is switched off nobody is asked. Who has answered can still change the answer,
  // and 'old' is the yes to less, which is then not asked about.
  const { countUsage } = withStandards(settings);
  if (sharesUsage === null) return countUsage ? 'ask' : undefined;
  if (!sharesUsage) return 'off';
  if (hasAgreed(user)) return 'on';
  return countUsage ? 'again' : 'old';
}

// version is the one that the page showed with its question. A yes from a page that was loaded
// before the list grew counts only as a yes to the old list. A No deletes what was counted, in the
// same transaction.
export async function chooseUsage(userId, shares, version) {
  if (!shares) forgetUsage(userId);
  let agreedTo = null;
  if (shares) agreedTo = version === USAGE_VERSION ? USAGE_VERSION : 1;
  await inTransaction(async (client) => {
    await client.query('UPDATE users SET shares_usage = $2, usage_version = $3 WHERE id = $1', [
      userId,
      shares,
      agreedTo,
    ]);
    if (!shares) {
      await client.query("DELETE FROM events WHERE user_id = $1 AND kind = 'usage'", [userId]);
    }
  });
}

// What a page gets to know about its user. Only the owner's answer says that there is an owner.
export function toPublicUser({ id, name, email, role }) {
  const user = { id, name, email };
  return role === 'OWNER_ADMIN' ? { ...user, isOwner: true } : user;
}

// isEmailConfirmed: a code from an email proved the address.
export async function addUser({ name, email, passwordHash }, { isEmailConfirmed = false } = {}) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, email_confirmed_at)
       VALUES ($1, $2, $3, CASE WHEN $4 THEN now() END)
       RETURNING id, name, email,
         EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS "hasOwner"`,
      [name, email, passwordHash, isEmailConfirmed]
    );
    const { hasOwner, ...user } = rows[0];
    return { user, hasOwner };
  } catch (error) {
    // The database decides, so two requests at the same moment cannot both succeed.
    if (error.code === UNIQUE_VIOLATION) {
      throw new HttpError(409, 'This email is already registered.', 'email');
    }
    throw error;
  }
}

export async function createUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  return addUser({ name, email, passwordHash });
}

// Finds nobody when the email or the password is wrong. The version belongs to the password that was
// compared, so a login cannot outlive a password that is changed at the same moment.
export async function findUserByLogin({ email, password }) {
  const { rows } = await pool.query(
    // A row also for an address without an account, to know if there is an owner.
    `SELECT u.id, u.name, u.email, u.role, u.disabled_at, u.password_hash, u.password_version,
       o.has_owner AS "hasOwner"
     FROM (SELECT EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS has_owner) o
     LEFT JOIN users u ON u.email = $1`,
    [email]
  );
  const found = rows[0];
  const { hasOwner } = found;
  // The id is null when nobody has this address.
  if (!(await isRightPassword(password, found.password_hash ?? undefined))) {
    return { account: { id: found.id, hasOwner } };
  }
  return {
    user: toPublicUser(found),
    passwordVersion: found.password_version,
    isDisabled: found.disabled_at !== null,
    account: { id: found.id, hasOwner },
  };
}

export async function hasAccount(email) {
  const { rows } = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  return rows.length > 0;
}

// The owner's password cannot be reset by email: whoever takes over the mailbox must not get the
// account. `npm run owner` sets it.
export async function canResetPassword(email) {
  const { rows } = await pool.query("SELECT 1 FROM users WHERE email = $1 AND role = 'USER'", [
    email,
  ]);
  return rows.length > 0;
}

// Every login with the old password ends, on all devices. Nothing when there is no such account.
// Only called after a code from an email, so the address is confirmed too.
export async function changePassword(email, password) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const { rows } = await pool.query(
    `UPDATE users SET password_hash = $2, password_version = password_version + 1,
       email_confirmed_at = COALESCE(email_confirmed_at, now())
     WHERE email = $1 AND role = 'USER'
     RETURNING id, EXISTS (SELECT 1 FROM users WHERE role = 'OWNER_ADMIN') AS "hasOwner"`,
    [email, passwordHash]
  );
  return rows[0];
}
