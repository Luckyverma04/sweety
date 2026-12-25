import { Router } from 'express';
import { readPrivacy } from '../services/privacy.js';

export const privacyRouter = Router();

// For everyone, also without a login.
privacyRouter.get('/', async (req, res) => {
  res.json(await readPrivacy());
});
