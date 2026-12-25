import { Router } from 'express';
import { config } from '../config.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { record } from '../services/record.js';
import {
  getEmailState,
  readReminderSettings,
  saveReminderSettings,
} from '../services/reminderSettings.js';
import {
  addAppReminders,
  countUnread,
  dismissReminder,
  listReminders,
  markAllRead,
  markRead,
  snoozeReminder,
} from '../services/reminders.js';
import { readCount } from '../utils/adminQuery.js';
import { zoneOf } from '../utils/dates.js';
import { addressNotFound } from '../utils/httpError.js';
import { validateReminders } from '../utils/validateReminders.js';

export const remindersRouter = Router();

// The owner is never reminded, so these addresses do not exist for them.
remindersRouter.use(requireAuth, (req, res, next) => {
  if (req.user.role !== 'USER') throw addressNotFound();
  next();
});

async function sendSettings(req, res) {
  res.json({
    settings: await readReminderSettings(req.userId),
    defaultTimeZone: config.timeZone,
    emailState: getEmailState(req.user),
  });
}

remindersRouter.get('/settings', sendSettings);

remindersRouter.put('/settings', async (req, res) => {
  const settings = validateReminders(req.body);
  const wasOn = await saveReminderSettings(req.userId, settings);
  if (settings.isOn !== wasOn) {
    record(req, settings.isOn ? 'reminders_turned_on' : 'reminders_turned_off');
  }
  await sendSettings(req, res);
});

// Opening the list also makes the reminders that are due, also without a run of the runner.
remindersRouter.get('/', async (req, res) => {
  const page = Math.max(1, readCount(req.query.page, 1));
  await addAppReminders({ userId: req.userId, isCatchUp: true });
  const list = await listReminders(req.userId, page, zoneOf(req.user));
  res.json({ ...list, unread: await countUnread(req.userId) });
});

remindersRouter.post('/read-all', async (req, res) => {
  await markAllRead(req.userId);
  res.status(204).end();
});

remindersRouter.post('/:id/read', async (req, res) => {
  await markRead(req.userId, req.params.id);
  record(req, 'reminder_opened');
  res.status(204).end();
});

remindersRouter.post('/:id/dismiss', async (req, res) => {
  await dismissReminder(req.userId, req.params.id);
  record(req, 'reminder_dismissed');
  res.status(204).end();
});

remindersRouter.post('/:id/snooze', async (req, res) => {
  const snoozedUntil = await snoozeReminder(req.userId, req.params.id);
  record(req, 'reminder_snoozed');
  res.json({ snoozedUntil });
});
