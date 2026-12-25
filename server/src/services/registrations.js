import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { accountExistsEmail, verifyEmail } from '../emails/messages.js';
import { logEmailError, sendEmail } from '../emails/sendEmail.js';
import { HttpError } from '../utils/httpError.js';
import { checkCode, createCode, forgetCode } from './emailCodes.js';
import { addUser, BCRYPT_COST, hasAccount, isRightPassword, WRONG_LOGIN } from './users.js';

export async function deleteOldRegistrations() {
  await pool.query("DELETE FROM registrations WHERE created_at < now() - interval '1 day'");
}

// Used with EMAIL_VERIFICATION=true. Someone who registers becomes a user only after entering the
// code from the email. Until then nobody owns the address, so a later registration replaces this one.
export async function startRegistration({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  await deleteOldRegistrations();
  await pool.query(
    `INSERT INTO registrations (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET
       name = excluded.name, password_hash = excluded.password_hash, created_at = now()`,
    [name, email, passwordHash]
  );
  return sendVerificationCode(email);
}

// An address that has an account goes the same way, only with another email. So neither the answer
// nor its time tells who has an account, but the owner of the address gets to know.
export async function sendVerificationCode(email) {
  const { code, resendInSeconds } = await createCode(email, 'register');
  if (!code) return { resendInSeconds };

  const message = (await hasAccount(email)) ? accountExistsEmail() : verifyEmail(code);
  try {
    await sendEmail(email, message);
  } catch (error) {
    logEmailError(error);
    await forgetCode(email, 'register');
    throw new HttpError(502, 'The email could not be sent. Please try again in a few minutes.');
  }
  return { resendInSeconds };
}

// Finds nothing when the email or the password is wrong.
export async function findRegistration({ email, password }) {
  const { rows } = await pool.query(
    'SELECT name, email, password_hash AS "passwordHash" FROM registrations WHERE email = $1',
    [email]
  );
  return (await isRightPassword(password, rows[0]?.passwordHash)) ? rows[0] : undefined;
}

// The code proves that the inbox is theirs, and the password which registration is theirs. With the
// code alone, a stranger could register the address again just before, with a password of their own.
export async function finishRegistration({ email, password, code }) {
  const registration = await findRegistration({ email, password });
  if (!registration) throw new HttpError(401, WRONG_LOGIN);
  await checkCode(email, 'register', code);
  const added = await addUser(registration, { isEmailConfirmed: true });
  await pool.query('DELETE FROM registrations WHERE email = $1', [email]);
  return added;
}
