import { Router } from 'express';
import { checkLogin, createUser } from '../services/users.js';
import { setLoginCookie } from '../utils/loginCookie.js';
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
