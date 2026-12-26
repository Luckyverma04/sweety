import { Router } from 'express';
import { askPage, badLinkPage, donePage } from '../emails/unsubscribePage.js';
import { turnEmailsOff } from '../services/reminderSettings.js';
import { readUnsubscribeToken } from '../utils/unsubscribeToken.js';

// For the link in a reminder email, without a login. The token in the address is the proof, and it
// can do nothing but turn these emails off.
export const unsubscribeRouter = Router();

// GET only shows a button: mail programs and scanners open links by themselves. A mail program that
// offers "Unsubscribe" sends the POST itself.
function withUser(handle) {
  return async (req, res) => {
    const token = String(req.query.token);
    const userId = readUnsubscribeToken(token);
    if (!userId) {
      res.status(400).send(badLinkPage());
      return;
    }
    res.send(await handle(userId, token));
  };
}

unsubscribeRouter.get(
  '/unsubscribe',
  withUser((userId, token) => askPage(`/api/reminders/unsubscribe?token=${token}`))
);

unsubscribeRouter.post(
  '/unsubscribe',
  withUser(async (userId) => {
    await turnEmailsOff(userId);
    return donePage();
  })
);
