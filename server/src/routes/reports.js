import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { getReport } from '../services/reports.js';
import { checkDate, getToday } from '../utils/dates.js';

export const reportsRouter = Router();

// On the router, so no report can be left unprotected.
reportsRouter.use(requireAuth);

// The three reports differ only in their type, so they share one handler.
function sendReport(type) {
  return async (req, res) => {
    const { date } = req.query;
    checkDate(date, getToday());
    res.json({ report: await getReport(req.userId, type, date) });
  };
}

reportsRouter.get('/daily', sendReport('daily'));
reportsRouter.get('/month-to-date', sendReport('month-to-date'));
reportsRouter.get('/monthly', sendReport('monthly'));
