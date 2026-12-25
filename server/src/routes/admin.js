import { Router } from 'express';
import { requireFreshCode, requireOwner, requireOwnerSession } from '../middleware/requireOwner.js';
import { writeAudit } from '../services/admin/audit.js';
import {
  confirmOwnerSession,
  endOwnerSession,
  SESSION_HOURS,
  startOwnerSession,
} from '../services/admin/ownerSessions.js';
import { checkFreshCode, checkSecondStep } from '../services/admin/secondStep.js';
import { clearOwnerCookie, setOwnerCookie } from '../utils/ownerCookie.js';

// Every admin address is here, in one flat router, so that the order below protects them all and
// adminAccess.test.js can list them.
export const adminRouter = Router();

adminRouter.use(requireOwner);

adminRouter.post('/login', async (req, res) => {
  const kind = await checkSecondStep(req.userId, req.body ?? {});
  const { token, confirmedUntil } = await startOwnerSession(req.userId, req.loginId);
  await writeAudit(null, 'console_opened', req.userId, kind);
  setOwnerCookie(res, token, SESSION_HOURS);
  res.json({ confirmedUntil });
});

adminRouter.use(requireOwnerSession);

adminRouter.get('/session', (req, res) => {
  res.json({ confirmedUntil: req.ownerSession.confirmedUntil });
});

adminRouter.post('/logout', async (req, res) => {
  await endOwnerSession(req.ownerSession.tokenHash);
  clearOwnerCookie(res);
  res.status(204).end();
});

adminRouter.post('/confirm', async (req, res) => {
  await checkFreshCode(req.userId, req.body ?? {});
  res.json({ confirmedUntil: await confirmOwnerSession(req.ownerSession.tokenHash) });
});

// Everything below that changes something needs a code from the last 10 minutes.
adminRouter.use(requireFreshCode);
