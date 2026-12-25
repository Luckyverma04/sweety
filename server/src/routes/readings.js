import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { record } from '../services/record.js';
import {
  addReading,
  deleteReading,
  findReading,
  listReadings,
  updateReading,
} from '../services/readings.js';
import { checkDate, getToday } from '../utils/dates.js';
import { validateReading } from '../utils/validateReading.js';

export const readingsRouter = Router();

// On the router, so no reading route can be left unprotected.
readingsRouter.use(requireAuth);

readingsRouter.get('/', async (req, res) => {
  // ?date= is one day, the same as a range that starts and ends on it.
  const { date, from = date, to = date } = req.query;
  if (from !== undefined || to !== undefined) {
    checkDate(from, getToday());
    checkDate(to, getToday());
  }
  res.json({ readings: await listReadings(req.userId, from, to) });
});

readingsRouter.post('/', async (req, res) => {
  const reading = await addReading(req.userId, validateReading(req.body, getToday()));
  record(req, 'reading_added');
  res.status(201).json({ reading });
});

readingsRouter.put('/:id', async (req, res) => {
  // First, so a missing reading gives 404 whatever the body holds.
  const { id } = await findReading(req.userId, req.params.id);
  const reading = await updateReading(req.userId, id, validateReading(req.body, getToday()));
  record(req, 'reading_changed');
  res.json({ reading });
});

readingsRouter.delete('/:id', async (req, res) => {
  await deleteReading(req.userId, req.params.id);
  record(req, 'reading_deleted');
  res.status(204).end();
});
