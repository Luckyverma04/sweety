import { pool } from '../src/db.js';

// For the browser tests: a week of reminders of the past for one account, which the API cannot make.
// Run with NODE_ENV=test and the id of the account and its today.
if (process.env.NODE_ENV !== 'test') throw new Error('Only for the test database.');
const [userId, today] = process.argv.slice(2);

await pool.query(
  `INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at)
   SELECT $1, $2::date - back, t.slot, 'app', ($2::date - back + t.time)::timestamptz, now()
   FROM generate_series(1, 7) AS back,
     (VALUES ('morning_fasting', time '07:00'), ('after_breakfast', time '09:30'),
             ('after_lunch', time '14:00'), ('after_dinner', time '21:00')) AS t(slot, time)`,
  [userId, today]
);
await pool.end();
