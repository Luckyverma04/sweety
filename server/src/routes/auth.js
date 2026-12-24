import { Router } from 'express';
import { limitLogins, limitRegistrations } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { cancelLogin } from '../services/logins.js';
import { checkLogin, createUser, findUserById } from '../services/users.js';
import { getToday } from '../utils/dates.js';
import { clearLoginCookie, readLoginCookie, setLoginCookie } from '../utils/loginCookie.js';
import { validateLogin, validateRegistration } from '../utils/validateUser.js';

export const authRouter = Router();

authRouter.post('/register', limitRegistrations, async (req, res) => {
  const user = await createUser(validateRegistration(req.body));
  res.status(201).json({ user });
});

authRouter.post('/login', limitLogins, async (req, res) => {
  const user = await checkLogin(validateLogin(req.body));
  setLoginCookie(res, user.id);
  res.json({ user });
});

authRouter.post('/logout', async (req, res) => {
  const login = readLoginCookie(req);
  if (login?.loginId) await cancelLogin(login);
  clearLoginCookie(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await findUserById(req.userId);
  res.json({ user, today: getToday() });
});
