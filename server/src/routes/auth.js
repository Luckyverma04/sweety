import { Router } from 'express';
import { config } from '../config.js';
import { limitLogins, limitRegistrations } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { cancelLogin } from '../services/logins.js';
import { requestPasswordReset, resetPassword } from '../services/passwordReset.js';
import {
  findRegistration,
  finishRegistration,
  sendVerificationCode,
  startRegistration,
} from '../services/registrations.js';
import { createUser, findUserById, findUserByLogin, WRONG_LOGIN } from '../services/users.js';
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
  const { user, passwordVersion } = await findUserByLogin(details);
  if (user) {
    setLoginCookie(res, user.id, passwordVersion);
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
  setLoginCookie(res, user.id);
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

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await findUserById(req.userId);
  res.json({ user, today: getToday(), hour: getHour() });
});
