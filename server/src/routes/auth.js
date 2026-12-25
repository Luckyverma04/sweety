import { Router } from 'express';
import { config } from '../config.js';
import { limitLogins, limitRegistrations } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { cancelLogin, rememberLogin } from '../services/logins.js';
import { requestPasswordReset, resetPassword } from '../services/passwordReset.js';
import {
  findRegistration,
  finishRegistration,
  sendVerificationCode,
  startRegistration,
} from '../services/registrations.js';
import { createUser, findUserByLogin, toPublicUser, WRONG_LOGIN } from '../services/users.js';
import { getHour, getToday } from '../utils/dates.js';
import { HttpError } from '../utils/httpError.js';
import { clearLoginCookie, readLoginCookie, setLoginCookie } from '../utils/loginCookie.js';
import {
  validateEmail,
  validateLogin,
  validateNewPassword,
  validateRegistration,
  validateVerification,
} from '../utils/validateUser.js';

export const authRouter = Router();

async function logIn(req, res, userId, passwordVersion) {
  await rememberLogin(setLoginCookie(res, userId, passwordVersion), req.get('User-Agent'));
}

authRouter.post('/register', limitRegistrations, async (req, res) => {
  const details = validateRegistration(req.body);
  if (config.isEmailOn) {
    // The same answer for every address, so it tells nobody who has an account.
    res.status(202).json(await startRegistration(details));
  } else {
    res.status(201).json({ user: await createUser(details) });
  }
});

authRouter.post('/login', limitLogins, async (req, res) => {
  const details = validateLogin(req.body);
  const { user, passwordVersion, isDisabled } = await findUserByLogin(details);
  // Said only after the right password, so it tells a stranger nothing about the address.
  if (isDisabled) {
    throw new HttpError(403, 'This account is disabled. Please contact the owner of this site.');
  }
  if (user) {
    await logIn(req, res, user.id, passwordVersion);
    res.json({ user });
  } else if (config.isEmailOn && (await findRegistration(details))) {
    // The password is right, but the code is still missing. A new one is sent.
    res.status(202).json(await sendVerificationCode(details.email));
  } else {
    throw new HttpError(401, WRONG_LOGIN);
  }
});

authRouter.post('/verify-email', limitLogins, async (req, res) => {
  const user = await finishRegistration(validateVerification(req.body));
  await logIn(req, res, user.id);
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

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.user), today: getToday(), hour: getHour() });
});
