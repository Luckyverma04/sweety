import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { record } from '../services/record.js';
import {
  addReading,
  deleteReading,
  findLastDay,
  findReading,
  listReadings,
  updateReading,
} from '../services/readings.js';
import { checkDate, getUserToday } from '../utils/dates.js';
import { validateReading } from '../utils/validateReading.js';

export const readingsRouter = Router();

// On the router, so no reading route can be left unprotected.
readingsRouter.use(requireAuth);

readingsRouter.get('/', async (req, res) => {
  // ?date= is one day, the same as a range that starts and ends on it.
  const { date, from = date, to = date } = req.query;
  if (from !== undefined || to !== undefined) {
    const lastDay = await findLastDay(req.userId, getUserToday(req.user), [from, to]);
    checkDate(from, lastDay);
    checkDate(to, lastDay);
  }
  res.json({ readings: await listReadings(req.userId, from, to) });
});

readingsRouter.post('/', async (req, res) => {
  const reading = await addReading(req.userId, validateReading(req.body, getUserToday(req.user)));
  record(req, 'reading_added');
  res.status(201).json({ reading });
});

readingsRouter.put('/:id', async (req, res) => {
  // First, so a missing reading gives 404 whatever the body holds.
  const { id, date } = await findReading(req.userId, req.params.id);
  const today = getUserToday(req.user);
  // A reading keeps its date also when that day is still to come after a move west.
  const lastDay = req.body?.date === date && date > today ? date : today;
  const reading = await updateReading(req.userId, id, validateReading(req.body, lastDay));
  record(req, 'reading_changed');
  res.json({ reading });
});

readingsRouter.delete('/:id', async (req, res) => {
  await deleteReading(req.userId, req.params.id);
  record(req, 'reading_deleted');
  res.status(204).end();
});
