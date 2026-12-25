import { Router } from 'express';
import { config } from '../config.js';
import { limitLogins, limitRegistrations } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { deleteAccount } from '../services/account.js';
import { cancelLogin, rememberLogin } from '../services/logins.js';
import { requestPasswordReset, resetPassword } from '../services/passwordReset.js';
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
import { getHour, getToday } from '../utils/dates.js';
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

authRouter.post('/register', limitRegistrations, async (req, res) => {
  const details = validateRegistration(req.body);
  if (config.isEmailOn) {
    // The same answer for every address, so it tells nobody who has an account.
    res.status(202).json(await startRegistration(details));
  } else {
    const { user } = await createUser(details);
    res.status(201).json({ user });
  }
});

authRouter.post('/login', limitLogins, async (req, res) => {
  const details = validateLogin(req.body);
  const { user, passwordVersion, isDisabled, hasOwner } = await findUserByLogin(details);
  // Said only after the right password, so it tells a stranger nothing about the address.
  if (isDisabled) {
    throw new HttpError(403, 'This account is disabled. Please contact the owner of this site.');
  }
  if (user) {
    await logIn(req, res, { userId: user.id, passwordVersion, hasOwner });
    res.json({ user });
  } else if (config.isEmailOn && (await findRegistration(details))) {
    // The password is right, but the code is still missing. A new one is sent.
    res.status(202).json(await sendVerificationCode(details.email));
  } else {
    throw new HttpError(401, WRONG_LOGIN);
  }
});

authRouter.post('/verify-email', limitLogins, async (req, res) => {
  const { user, hasOwner } = await finishRegistration(validateVerification(req.body));
  await logIn(req, res, { userId: user.id, hasOwner });
  res.status(201).json({ user });
});

authRouter.post('/forgot-password', limitRegistrations, async (req, res) => {
  res.status(202).json(await requestPasswordReset(validateEmail(req.body)));
});

authRouter.post('/reset-password', limitLogins, async (req, res) => {
  await resetPassword(validateNewPassword(req.body));
  res.status(204).end();
});

authRouter.post('/logout', async (req, res) => {
  const login = readLoginCookie(req);
  if (login?.loginId) await cancelLogin(login);
  clearLoginCookie(res);
  res.status(204).end();
});

authRouter.delete('/account', limitLogins, requireAuth, async (req, res) => {
  if (req.user.role !== 'USER') {
    throw new HttpError(403, 'The owner’s account can only be deleted after `npm run owner`.');
  }
  await deleteAccount(req.userId, validatePassword(req.body));
  clearLoginCookie(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  const usage = getUsageChoice(req.user);
  const user = toPublicUser(req.user);
  res.json({ user, today: getToday(), hour: getHour(), ...(usage && { usage }) });
});

authRouter.put('/usage', requireAuth, async (req, res) => {
  if (!getUsageChoice(req.user)) throw addressNotFound();
  const { share } = req.body ?? {};
  check(typeof share === 'boolean', 'share', 'Please choose yes or no.');
  await chooseUsage(req.userId, share);
  res.status(204).end();
});
