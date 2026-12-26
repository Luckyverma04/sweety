import { Router } from 'express';
import { config } from '../config.js';
import { requireFreshCode, requireOwner, requireOwnerSession } from '../middleware/requireOwner.js';
import { record } from '../services/record.js';
import { listEvents, openActivity } from '../services/admin/activity.js';
import { listAudit, writeAudit } from '../services/admin/audit.js';
import { readEmails } from '../services/admin/emails.js';
import { countOpenFeedback, listFeedback, markFeedback } from '../services/admin/feedback.js';
import { readFeatures } from '../services/admin/features.js';
import { readJourney } from '../services/admin/journey.js';
import { readOverview } from '../services/admin/overview.js';
import {
  confirmOwnerSession,
  endOwnerSession,
  SESSION_HOURS,
  startOwnerSession,
} from '../services/admin/ownerSessions.js';
import { checkFreshCode, checkSecondStep } from '../services/admin/secondStep.js';
import { changeSetting, readAllSettings } from '../services/admin/settings.js';
import { cleanUpNow, readRetention } from '../services/admin/retention.js';
import { readSecurity } from '../services/admin/security.js';
import { endSession, listSessions } from '../services/admin/sessions.js';
import { readHealth, readPerformance } from '../services/admin/system.js';
import {
  countWaiting,
  disableUser,
  enableUser,
  endAllSessions,
  findUser,
  listUsers,
  showEmail,
} from '../services/admin/users.js';
import { readWebsite } from '../services/admin/website.js';
import {
  readCount,
  readDays,
  readFeedbackId,
  readSessionId,
  readText,
  readUserId,
  readWord,
} from '../utils/adminQuery.js';
import { readRange } from '../utils/dates.js';
import { check, HttpError } from '../utils/httpError.js';
import { clearOwnerCookie, setOwnerCookie } from '../utils/ownerCookie.js';

// Every admin address is here, in one flat router, so that the order below protects them all and
// adminAccess.test.js can list them.
export const adminRouter = Router();

adminRouter.use(requireOwner);

// What the frame of the console shows. It writes times and days in the time zone of the app, not of
// the computer.
async function describeConsole(confirmedUntil) {
  const openFeedback = await countOpenFeedback();
  const { timeZone, isDemoData } = config;
  return { confirmedUntil, timeZone, openFeedback, ...(isDemoData && { isDemoData }) };
}

// Waits for a check of the second step, and notes a refused try, also while it is locked.
async function noteRefused(req, check) {
  try {
    return await check;
  } catch (error) {
    if (error instanceof HttpError) record(req, 'code_refused', { detail: 'console' });
    throw error;
  }
}

adminRouter.post('/login', async (req, res) => {
  const kind = await noteRefused(req, checkSecondStep(req.userId, req.body ?? {}));
  const { token, confirmedUntil } = await startOwnerSession(req.userId, req.loginId);
  await writeAudit(null, 'console_opened', req.userId, kind);
  setOwnerCookie(res, token, SESSION_HOURS);
  res.json(await describeConsole(confirmedUntil));
});

adminRouter.use(requireOwnerSession);

adminRouter.get('/session', async (req, res) => {
  res.json(await describeConsole(req.ownerSession.confirmedUntil));
});

adminRouter.post('/logout', async (req, res) => {
  await endOwnerSession(req.ownerSession.tokenHash);
  clearOwnerCookie(res);
  res.status(204).end();
});

adminRouter.post('/confirm', async (req, res) => {
  await noteRefused(req, checkFreshCode(req.userId, req.body ?? {}));
  res.json({ confirmedUntil: await confirmOwnerSession(req.ownerSession.tokenHash) });
});

// Everything below that changes something needs a code from the last 10 minutes.
adminRouter.use(requireFreshCode);

adminRouter.get('/overview', async (req, res) => {
  res.json(await readOverview(readDays(req.query.days)));
});

adminRouter.get('/website', async (req, res) => {
  res.json(await readWebsite(readDays(req.query.days)));
});

adminRouter.get('/features', async (req, res) => {
  res.json(await readFeatures(readDays(req.query.days)));
});

adminRouter.get('/emails', async (req, res) => {
  res.json(await readEmails(readDays(req.query.days)));
});

adminRouter.get('/health', async (req, res) => {
  res.json(await readHealth());
});

adminRouter.get('/performance', async (req, res) => {
  res.json(await readPerformance(readDays(req.query.days)));
});

adminRouter.get('/settings', async (req, res) => {
  res.json(await readAllSettings());
});

adminRouter.put('/settings', async (req, res) => {
  const { name, value } = req.body ?? {};
  await changeSetting(name, typeof value === 'string' ? value.trim() : value);
  res.status(204).end();
});

adminRouter.get('/feedback', async (req, res) => {
  const { status, before } = req.query;
  res.json(
    await listFeedback({
      status: readWord(status, ['open']),
      before: readCount(before, Number.MAX_SAFE_INTEGER),
    })
  );
});

adminRouter.put('/feedback/:id', async (req, res) => {
  const id = readFeedbackId(req.params.id);
  const { done } = req.body ?? {};
  check(typeof done === 'boolean', 'done', 'Please say if it is done.');
  await markFeedback(id, done);
  res.status(204).end();
});

adminRouter.get('/privacy', async (req, res) => {
  res.json(await readRetention());
});

adminRouter.post('/privacy/clean-up', async (req, res) => {
  await cleanUpNow();
  res.status(204).end();
});

adminRouter.get('/security', async (req, res) => {
  res.json(await readSecurity(readDays(req.query.days)));
});

adminRouter.get('/events', async (req, res) => {
  const { user, kind, device, days, before } = req.query;
  const userId = user === undefined ? 0 : readUserId(user);
  if (userId) await openActivity(userId);
  res.json(
    await listEvents({
      userId,
      kind: readWord(kind, ['account', 'usage']),
      device: readWord(device, ['phone', 'tablet', 'computer']),
      days: readDays(days),
      before: readCount(before, Number.MAX_SAFE_INTEGER),
    })
  );
});

adminRouter.get('/users', async (req, res) => {
  const { search, status, sort, skip } = req.query;
  const page = await listUsers({
    search: readText(search),
    status: readText(status),
    sort: readText(sort),
    skip: readCount(skip),
  });
  res.json({ ...page, waitingForCode: await countWaiting() });
});

adminRouter.get('/users/:id', async (req, res) => {
  res.json({ user: await findUser(readUserId(req.params.id)) });
});

adminRouter.get('/users/:id/journey', async (req, res) => {
  const userId = readUserId(req.params.id);
  const before = readCount(req.query.before);
  res.json(await readJourney(userId, { ...readRange(req.query), before }));
});

adminRouter.post('/users/:id/show-email', async (req, res) => {
  res.json({ email: await showEmail(readUserId(req.params.id)) });
});

adminRouter.post('/users/:id/end-sessions', async (req, res) => {
  await endAllSessions(readUserId(req.params.id));
  res.status(204).end();
});

adminRouter.post('/users/:id/disable', async (req, res) => {
  await disableUser(readUserId(req.params.id));
  res.status(204).end();
});

adminRouter.post('/users/:id/enable', async (req, res) => {
  await enableUser(readUserId(req.params.id));
  res.status(204).end();
});

adminRouter.get('/sessions', async (req, res) => {
  const { user, skip } = req.query;
  const userId = user === undefined ? 0 : readUserId(user);
  res.json(await listSessions({ userId, skip: readCount(skip) }));
});

adminRouter.post('/sessions/:id/end', async (req, res) => {
  await endSession(readSessionId(req.params.id));
  res.status(204).end();
});

adminRouter.get('/audit', async (req, res) => {
  res.json(await listAudit(readCount(req.query.before, Number.MAX_SAFE_INTEGER)));
});
