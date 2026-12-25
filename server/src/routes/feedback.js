import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { canSendFeedback, sendFeedback } from '../services/feedback.js';
import { record } from '../services/record.js';
import { addressNotFound } from '../utils/httpError.js';
import { validateFeedback } from '../utils/validateFeedback.js';

export const feedbackRouter = Router();

feedbackRouter.post('/', requireAuth, async (req, res) => {
  if (!canSendFeedback(req.user)) throw addressNotFound();
  await sendFeedback(req.userId, validateFeedback(req.body));
  record(req, 'feedback_sent');
  res.status(204).end();
});
