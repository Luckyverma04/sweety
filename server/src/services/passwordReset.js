import { config } from '../config.js';
import { passwordChangedEmail, resetPasswordEmail } from '../emails/messages.js';
import { logEmailError, sendEmail } from '../emails/sendEmail.js';
import { HttpError } from '../utils/httpError.js';
import { checkCode, createCode } from './emailCodes.js';
import { canResetPassword, changePassword } from './users.js';

async function sendIfAccount(email, code) {
  if (await canResetPassword(email)) await sendEmail(email, resetPasswordEmail(code));
}

export async function requestPasswordReset(email) {
  if (!config.isEmailOn) {
    throw new HttpError(503, 'This server does not send emails, so it cannot reset a password.');
  }
  const { code, resendInSeconds } = await createCode(email, 'reset_password');
  // Nobody waits for the email, and an error goes only to the log. Only an address with an account
  // gets one, so a slow answer or an error message would tell who has an account.
  if (code) sendIfAccount(email, code).catch(logEmailError);
  return { resendInSeconds };
}

export async function resetPassword({ email, code, password }) {
  await checkCode(email, 'reset_password', code);
  const account = await changePassword(email, password);
  if (account) {
    // The password has changed already, so a problem with this email must not look like a failure.
    sendEmail(email, passwordChangedEmail()).catch(logEmailError);
  }
  return account;
}
