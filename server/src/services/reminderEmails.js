import { config, getLinkOrigin } from '../config.js';
import { inTransaction } from '../db.js';
import { reminderEmail } from '../emails/messages.js';
import { logEmailError, sendEmail } from '../emails/sendEmail.js';
import { makeUnsubscribeToken } from '../utils/unsubscribeToken.js';
import { DUE, listDueTimes } from './reminders.js';

// Brevo's free plan sends 300 emails a day, so the codes always have room.
export const DAILY_REMINDER_EMAILS = 150;
// By design a day has 4. A person who changes their time zone can get another date, but no more.
export const EMAILS_PER_PERSON = 4;
// Sent at the same time, so one run takes no longer than one email: cron-job.org waits 30 seconds.
export const EMAILS_PER_RUN = 30;

// Adds the rows of the emails to send now, and only the run that adds a row sends its email. So
// nothing is sent twice. The lock lets one run at a time count what is left of the day. A reading is
// looked for in the same statement, so right before the email goes out.
function claimEmails(due, now) {
  return inTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('sweety reminder emails'))");
    const { rows } = await client.query(
      // nth counts what the person got in the last 24 hours, and what would now be added.
      `WITH due AS (
         SELECT u.id AS user_id, d.date, t.slot, d.due_at,
           row_number() OVER (PARTITION BY u.id ORDER BY d.due_at) + (SELECT count(*)
             FROM reminders e WHERE e.user_id = u.id AND e.channel = 'email'
               AND e.created_at > $4::timestamptz - interval '24 hours') AS nth
         ${DUE}
           AND s.by_email AND u.email_confirmed_at IS NOT NULL
           -- Not for a reminder that was read, dismissed or put off in the app already.
           AND NOT EXISTS (SELECT 1 FROM reminders n WHERE n.user_id = u.id
             AND n.reading_date = d.date AND n.slot = t.slot
             AND (n.channel = 'email' OR n.state <> 'unread'))
       ), claimed AS (
         INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at)
         SELECT user_id, date, slot, 'email', due_at, $4::timestamptz FROM due
         WHERE nth <= $7
         ORDER BY due_at, user_id
         LIMIT LEAST($5::int, GREATEST(0, $6::int - (SELECT count(*) FROM reminders
           WHERE channel = 'email' AND created_at > $4::timestamptz - interval '24 hours')))
         ON CONFLICT DO NOTHING
         RETURNING user_id, slot
       )
       SELECT u.id, u.email, c.slot FROM claimed c JOIN users u ON u.id = c.user_id`,
      [due, config.timeZone, null, now, EMAILS_PER_RUN, DAILY_REMINDER_EMAILS, EMAILS_PER_PERSON]
    );
    return rows;
  });
}

function send({ id, email, slot }) {
  const url = `${getLinkOrigin()}/api/reminders/unsubscribe?token=${makeUnsubscribeToken(id)}`;
  return sendEmail(email, reminderEmail(slot, url));
}

// An email that cannot be sent is not tried again: after no answer it may have arrived all the same.
export async function sendReminderEmails(now = new Date()) {
  const none = { sent: 0, failed: 0 };
  if (!config.isEmailOn || !getLinkOrigin()) return none;
  const due = await listDueTimes(now);
  if (due === '[]') return none;

  const results = await Promise.allSettled((await claimEmails(due, now)).map(send));
  const errors = results.filter((result) => result.status === 'rejected');
  errors.forEach((result) => logEmailError(result.reason));
  return { sent: results.length - errors.length, failed: errors.length };
}
