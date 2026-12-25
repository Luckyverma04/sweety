import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { record } from '../services/record.js';
import { EVENTS } from '../utils/eventList.js';
import { addressNotFound, check } from '../utils/httpError.js';

export const eventsRouter = Router();

// What a page may tell: a name from the list and one of its words, and nothing else. A request with
// more in it is refused as a whole, so that nobody sends more by mistake.
eventsRouter.post('/', requireAuth, (req, res) => {
  if (!req.user.hasOwner) throw addressNotFound();
  const { name, detail, ...rest } = req.body ?? {};
  // Only text: ['page_viewed'] would be read as the name, and then the database refuses the row, and
  // every event that waits with it is lost. A detail must be exactly one of the words of the list.
  const isName = typeof name === 'string' && Object.hasOwn(EVENTS, name);
  const event = isName ? EVENTS[name] : undefined;
  const isKnown =
    event?.fromBrowser && event.details.includes(detail) && Object.keys(rest).length === 0;
  check(isKnown, null, 'This is not an event.');
  record(req, name, { detail });
  res.status(204).end();
});
