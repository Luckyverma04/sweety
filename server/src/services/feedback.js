import { config } from '../config.js';
import { inTransaction } from '../db.js';
import { HttpError } from '../utils/httpError.js';
import { withStandards } from '../utils/settingList.js';

const PER_DAY = 5;

// Only an ordinary user of a server with an owner, while the form is switched on.
export function canSendFeedback({ role, hasOwner, settings }) {
  return role === 'USER' && hasOwner && withStandards(settings).feedbackForm;
}

export async function sendFeedback(userId, { topic, message }) {
  const isStored = await inTransaction(async (client) => {
    // Locks the person, so that many requests at the same moment are counted one by one.
    await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const { rowCount } = await client.query(
      `INSERT INTO feedback (user_id, topic, message)
       SELECT $1::int, $2, $3 WHERE $4 > (
         SELECT count(*) FROM feedback WHERE user_id = $1 AND at >= date_trunc('day', now(), $5))`,
      [userId, topic, message, PER_DAY, config.timeZone]
    );
    return rowCount === 1;
  });
  if (!isStored) {
    throw new HttpError(429, 'Too many messages today. Please try again tomorrow.');
  }
}
