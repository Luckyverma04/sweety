import { Router } from 'express';
import { config } from '../config.js';
import { limitLogins, limitRegistrations } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { deleteAccount } from '../services/account.js';
import { canSendFeedback } from '../services/feedback.js';
import { readLastDay } from '../services/readings.js';
import { cancelLogin, rememberLogin } from '../services/logins.js';
import { requestPasswordReset, resetPassword } from '../services/passwordReset.js';
import { record } from '../services/record.js';
import { readRemindersForPage } from '../services/reminders.js';
import { noteOwner } from '../services/requestLog.js';
import { readSettings, toPageSettings } from '../services/settings.js';
import {
  findRegistration,
  finishRegistration,
  sendVerificationCode,
  startRegistration,
} from '../services/registrations.js';
import {
  chooseUsage,
  createUser,
  findUserByLogin,
  getUsageChoice,
  toPublicUser,
  WRONG_LOGIN,
} from '../services/users.js';
import { getHour, getUserToday, zoneOf } from '../utils/dates.js';
import { addressNotFound, check, HttpError } from '../utils/httpError.js';
import { clearLoginCookie, readLoginCookie, setLoginCookie } from '../utils/loginCookie.js';
import {
  validateEmail,
  validateLogin,
  validateNewPassword,
  validatePassword,
  validateRegistration,
  validateVerification,
} from '../utils/validateUser.js';

export const authRouter = Router();

// The owner's list of logins is only kept when there is an owner.
async function logIn(req, res, { userId, passwordVersion, hasOwner }) {
  const login = setLoginCookie(res, userId, passwordVersion);
  if (hasOwner) await rememberLogin(login, req.get('User-Agent'));
}

// Waits for work that checks a code from an email, and notes a refused one.
async function noteRefusedCode(req, purpose, work) {
  try {
    return await work;
  } catch (error) {
    if (error.field === 'code') record(req, 'code_refused', { detail: purpose });
    throw error;
  }
}

// Closed means closed: also for someone who registered before and still waits for the code.
async function refuseWhileClosed() {
  if (!(await readSettings()).registrationOpen) {
    throw new HttpError(403, 'New accounts are closed at the moment.');
  }
}

authRouter.post('/register', limitRegistrations, async (req, res) => {
  const details = validateRegistration(req.body);
  await refuseWhileClosed();
  if (config.isEmailOn) {
    // The same answer for every address, so it tells nobody who has an account.
    res.status(202).json(await startRegistration(details));
  } else {
    const { user, hasOwner } = await createUser(details);
    record(req, 'registered', { who: { id: user.id, hasOwner } });
    res.status(201).json({ user });
  }
});

authRouter.post('/login', limitLogins, async (req, res) => {
  const details = validateLogin(req.body);
  const { user, passwordVersion, isDisabled, account } = await findUserByLogin(details);
  noteOwner(account.hasOwner);
  // Said only after the right password, so it tells a stranger nothing about the address.
  if (isDisabled) {
    throw new HttpError(403, 'This account is disabled. Please contact the owner of this site.');
  }
  if (user) {
    await logIn(req, res, { userId: user.id, passwordVersion, hasOwner: account.hasOwner });
    record(req, 'logged_in', { who: account });
    res.json({ user });
  } else if (config.isEmailOn && (await findRegistration(details))) {
    // The password is right, but the code is still missing. A new one is sent.
    await refuseWhileClosed();
    res.status(202).json(await sendVerificationCode(details.email));
  } else {
    // Stored without the address: people type passwords into the wrong field.
    record(req, 'login_failed', { who: account });
    throw new HttpError(401, WRONG_LOGIN);
  }
});

authRouter.post('/verify-email', limitLogins, async (req, res) => {
  const details = validateVerification(req.body);
  await refuseWhileClosed();
  const { user, hasOwner } = await noteRefusedCode(req, 'register', finishRegistration(details));
  await logIn(req, res, { userId: user.id, hasOwner });
  record(req, 'registered', { who: { id: user.id, hasOwner } });
  record(req, 'email_verified', { who: { id: user.id, hasOwner } });
  res.status(201).json({ user });
});

authRouter.post('/forgot-password', limitRegistrations, async (req, res) => {
  res.status(202).json(await requestPasswordReset(validateEmail(req.body)));
});

authRouter.post('/reset-password', limitLogins, async (req, res) => {
  const details = validateNewPassword(req.body);
  const account = await noteRefusedCode(req, 'reset_password', resetPassword(details));
  if (account) record(req, 'password_changed', { who: account });
  res.status(204).end();
});

authRouter.post('/logout', async (req, res) => {
  const login = readLoginCookie(req);
  if (login?.loginId) {
    const cancelled = await cancelLogin(login);
    if (cancelled) {
      record(req, 'logged_out', { who: { id: login.userId, hasOwner: cancelled.hasOwner } });
    }
  }
  clearLoginCookie(res);
  res.status(204).end();
});

authRouter.delete('/account', limitLogins, requireAuth, async (req, res) => {
  if (req.user.role !== 'USER') {
    throw new HttpError(403, 'The owner’s account can only be deleted after `npm run owner`.');
  }
  await deleteAccount(req.userId, validatePassword(req.body));
  // Without the user number: the account and everything of it are gone.
  record(req, 'account_deleted', { who: { hasOwner: req.user.hasOwner } });
  clearLoginCookie(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const usage = getUsageChoice(req.user);
  const user = toPublicUser(req.user);
  const settings = toPageSettings(req.user.settings);
  const reminders = await readRemindersForPage(req.user);
  const today = getUserToday(req.user);
  const lastDay = await readLastDay(req.userId, today);
  res.json({
    user,
    today,
    // Only after a move west: a day after today that has a reading, to look at.
    ...(lastDay > today && { lastDay }),
    hour: getHour(new Date(), zoneOf(req.user)),
    ...(usage && { usage }),
    ...(canSendFeedback(req.user) && { canSendFeedback: true }),
    ...(Object.keys(settings).length > 0 && { settings }),
    ...reminders,
  });
});

authRouter.put('/usage', requireAuth, async (req, res) => {
  if (!getUsageChoice(req.user)) throw addressNotFound();
  const { share, version } = req.body ?? {};
  check(typeof share === 'boolean', 'share', 'Please choose yes or no.');
  await chooseUsage(req.userId, share, version);
  res.status(204).end();
});
