import { inTransaction, pool } from '../db.js';
import { HttpError } from '../utils/httpError.js';
import { isRightPassword } from './users.js';

// Deletes a user's account after their password. Everything that belongs to the account has ON
// DELETE CASCADE: readings and logins. The codes sent to the address have no account to hang on,
// so they are deleted by the address. The audit log keeps only the old user number.
export async function deleteAccount(userId, password) {
  const { rows } = await pool.query('SELECT email, password_hash FROM users WHERE id = $1', [
    userId,
  ]);
  // Not 401: the login is still good, only the password is wrong.
  if (!(await isRightPassword(password, rows[0]?.password_hash))) {
    throw new HttpError(400, 'This password is wrong.', 'password');
  }
  const { email } = rows[0];
  await inTransaction(async (client) => {
    await client.query('DELETE FROM email_codes WHERE email = $1', [email]);
    await client.query('DELETE FROM registrations WHERE email = $1', [email]);
    await client.query("DELETE FROM users WHERE id = $1 AND role = 'USER'", [userId]);
  });
}
