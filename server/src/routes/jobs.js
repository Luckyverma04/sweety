import { createHash, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { config } from '../config.js';
import { sendReminderEmails } from '../services/reminderEmails.js';
import { addAppReminders } from '../services/reminders.js';
import { addressNotFound } from '../utils/httpError.js';

// Work that a clock outside calls, such as cron-job.org. No login: a secret in a header.
export const jobsRouter = Router();

const hash = (text) => createHash('sha256').update(text).digest();

// The hashes have one length, so the time of the comparison tells nothing about the secret.
function isRightSecret(secret) {
  const { reminderSecret } = config;
  return Boolean(reminderSecret) && timingSafeEqual(hash(secret), hash(reminderSecret));
}

// Without the right secret the address looks like no address. The answer holds counts only.
jobsRouter.post('/reminders', async (req, res) => {
  if (!isRightSecret(req.get('X-Reminder-Secret') ?? '')) throw addressNotFound();
  const now = new Date();
  const reminders = await addAppReminders({ now });
  const emails = await sendReminderEmails(now);
  res.json({ reminders, emails });
});
