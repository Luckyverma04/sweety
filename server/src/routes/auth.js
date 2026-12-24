import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { checkLogin, createUser, findUserById } from '../services/users.js';
import { getToday } from '../utils/dates.js';
import { clearLoginCookie, setLoginCookie } from '../utils/loginCookie.js';
import { validateLogin, validateRegistration } from '../utils/validateUser.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const user = await createUser(validateRegistration(req.body));
  res.status(201).json({ user });
});

authRouter.post('/login', async (req, res) => {
  const user = await checkLogin(validateLogin(req.body));
  setLoginCookie(res, user.id);
  res.json({ user });
});

authRouter.post('/logout', (req, res) => {
  clearLoginCookie(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await findUserById(req.userId);
  res.json({ user, today: getToday() });
});
