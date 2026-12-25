import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { writeEmails } from '../src/services/emailLog.js';
import { DAILY_REMINDER_EMAILS, EMAILS_PER_RUN, sendReminderEmails } from '../src/services/reminderEmails.js';
import { addAppReminders, listDueTimes } from '../src/services/reminders.js';
import { DEFAULT_SLOTS } from '../src/utils/reminderTimes.js';
import { makeUnsubscribeToken } from '../src/utils/unsubscribeToken.js';
import { fakeBrevo, sentEmails } from './fakeBrevo.js';
import { logInAs } from './helpers.js';
import { makeOwner } from './ownerHelpers.js';
import { addPeople, listStored, turnOn } from './reminderHelpers.js';

const SECRET = 'a-test-secret-of-at-least-32-characters';
const APP_URL = 'https://sweety.example.com';
// 14:05 on 15 October in India: only the reminder of 14:00 is less than 2 hours old, as 09:30 is not.
const NOW = new Date('2026-10-15T08:35:00Z');
const BY_EMAIL = { byEmail: true };

let log;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  Object.assign(config, { reminderSecret: SECRET, isEmailOn: true, appOrigin: APP_URL });
  sentEmails.length = 0;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  log = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  Object.assign(config, { reminderSecret: undefined, isEmailOn: false, appOrigin: undefined });
  Object.assign(config, { apiOrigin: undefined, frontendOrigins: [] });
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const run = (secret = SECRET) =>
  request(app).post('/api/jobs/reminders').set('X-Reminder-Secret', secret);
const addReading = (userId, slot = 'after_lunch', date = '2026-10-15') =>
  pool.query(
    'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, 120)',
    [userId, date, slot]
  );
const byEmailOf = async (userId) =>
  (await pool.query('SELECT by_email FROM reminder_settings WHERE user_id = $1', [userId])).rows[0]
    .by_email;

test('one run makes the reminder and sends one email with no value and a link to turn it off', async () => {
  await addPeople(1, BY_EMAIL);

  const response = await run();

  expect([response.status, response.body]).toEqual([
    200,
    { reminders: 1, emails: { sent: 1, failed: 0 } },
  ]);
  const [email] = sentEmails;
  const url = `${APP_URL}/api/reminders/unsubscribe?token=${makeUnsubscribeToken(1)}`;
  expect(email).toMatchObject({
    address: 'p1@example.com',
    subject: 'A reminder from Sweety',
    headers: {
      'List-Unsubscribe': `<${url}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
  expect(email.text).toContain('You asked for a reminder: After lunch');
  expect(email.text).toContain(`Turn these emails off: ${url}`);
  expect(email.html).toContain(`href="${url}"`);
  expect(email.text.replace(url, '')).not.toMatch(/glucose|blood|sugar|diabet|reading|\d|p1/i);
  expect(await listStored('email')).toEqual(['1 2026-10-15 after_lunch']);
});

test.each([
  ['no header', ''],
  ['a wrong secret', `${SECRET}x`],
  ['the start of it', SECRET.slice(0, -1)],
])('with %s the address does not exist', async (what, secret) => {
  await addPeople(1, BY_EMAIL);

  const response = await run(secret);

  expect([response.status, response.body.error.message]).toEqual([
    404,
    'This address does not exist.',
  ]);
  expect(await listStored()).toEqual([]);
});

test('without a secret on the server the address does not exist', async () => {
  config.reminderSecret = undefined;

  expect((await run('')).status).toBe(404);
  expect((await run('undefined')).status).toBe(404);
  expect((await request(app).get('/api/jobs/reminders')).status).toBe(404);
});

test('the runner is not refused for its origin, and other changes still are', async () => {
  const fromElsewhere = (path) =>
    request(app).post(path).set('Sec-Fetch-Site', 'cross-site').set('Origin', 'https://evil.test');

  expect((await fromElsewhere('/api/jobs/reminders').set('X-Reminder-Secret', SECRET)).status).toBe(200);
  expect((await fromElsewhere('/api/jobs/reminders')).status).toBe(404);
  for (const path of ['/api/reminders/read-all', '/api/readings', '/api/auth/logout']) {
    expect((await fromElsewhere(path)).status).toBe(403);
  }
});

test('20 runs at the same moment send one email each', async () => {
  await addPeople(5, BY_EMAIL);

  const responses = await Promise.all(Array.from({ length: 20 }, () => run()));

  expect(responses.every((response) => response.status === 200)).toBe(true);
  expect(sentEmails.map((email) => email.address).sort()).toEqual(
    [1, 2, 3, 4, 5].map((n) => `p${n}@example.com`)
  );
  expect(await listStored()).toHaveLength(5);
});

test('nothing is sent again after a restart, also when the first email was lost', async () => {
  await addPeople(1, BY_EMAIL);
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('fetch failed');
  });
  expect((await run()).body.emails).toEqual({ sent: 0, failed: 1 });

  // A new server knows only what the database holds.
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  vi.setSystemTime(new Date('2026-10-15T09:00:00Z'));

  expect((await run()).body).toEqual({ reminders: 0, emails: { sent: 0, failed: 0 } });
  expect(sentEmails).toEqual([]);
});

test('when Brevo refuses, the run answers, the log holds no address and the owner sees it', async () => {
  await makeOwner();
  await addPeople(1, BY_EMAIL);
  vi.stubGlobal('fetch', async () => Response.json({ code: 'unauthorized' }, { status: 401 }));

  const response = await run();

  expect(response.body.emails).toEqual({ sent: 0, failed: 1 });
  expect(JSON.stringify(log.mock.calls)).not.toContain('@example.com');
  await writeEmails();
  const { rows } = await pool.query('SELECT purpose, result, reason FROM email_log');
  expect(rows).toEqual([{ purpose: 'reminder', result: 'refused', reason: 'unauthorized' }]);
});

test('a run that is late sends what is at most 2 hours old', async () => {
  await addPeople(1, BY_EMAIL);

  await sendReminderEmails(new Date('2026-10-15T10:30:01Z'));
  expect(sentEmails).toEqual([]);

  await sendReminderEmails(new Date('2026-10-15T10:30:00Z'));
  expect(sentEmails).toHaveLength(1);
});

test.each([
  // The clocks of New York skip 02:00 to 03:00 on 8 March, and repeat 01:00 to 02:00 on 1 November.
  ['the skipped 02:30', '02:30', '2026-03-08T07:00:00Z', 8],
  ['the doubled 01:30', '01:30', '2026-11-01T05:00:00Z', 8],
])('%s gives exactly one reminder and one email', async (what, time, from, runs) => {
  const slots = { ...DEFAULT_SLOTS, after_lunch: { isOn: true, time } };
  const off = { isOn: false, time: '12:00' };
  Object.assign(slots, { morning_fasting: off, after_breakfast: off, after_dinner: off });
  await addPeople(1, { byEmail: true, slots, zone: 'America/New_York' });

  for (let i = 0; i < runs; i += 1) {
    vi.setSystemTime(new Date(Date.parse(from) + i * 30 * 60_000));
    await run();
  }

  expect(await listStored()).toHaveLength(1);
  expect(sentEmails).toHaveLength(1);
});

test('each zone has its own date, on both sides of the date line', async () => {
  const slots = Object.fromEntries(
    Object.keys(DEFAULT_SLOTS).map((slot) => [slot, { isOn: slot === 'after_lunch', time: '14:00' }])
  );
  await addPeople(1, { slots, zone: 'Pacific/Kiritimati' });
  await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ('b', 'b@example.com', 'x')"
  );
  await turnOn(2, { slots, zone: 'Pacific/Pago_Pago' });

  // 14:00 on the 16th in Kiritimati is 00:00 UTC, and 14:00 on the 15th in Pago Pago is 01:00 on
  // the 16th in UTC.
  await addAppReminders({ now: new Date('2026-10-16T01:00:00Z') });

  expect(await listStored()).toEqual(['1 2026-10-16 after_lunch', '2 2026-10-15 after_lunch']);
});

test('just after midnight the reminder belongs to the day before', async () => {
  const slots = { ...DEFAULT_SLOTS, after_dinner: { isOn: true, time: '23:30' } };
  await addPeople(1, { byEmail: true, slots });

  // 00:10 on the 16th in India.
  await sendReminderEmails(new Date('2026-10-15T18:40:00Z'));

  expect(await listStored('email')).toEqual(['1 2026-10-15 after_dinner']);
});

test('nothing for a slot with a reading, a slot that is off, or reminders that are off', async () => {
  await addPeople(3, BY_EMAIL);
  await addReading(1);
  await pool.query(
    `UPDATE reminder_settings SET slots = jsonb_set(slots, '{after_lunch,isOn}', 'false') WHERE user_id = 2`
  );
  await pool.query('UPDATE reminder_settings SET is_on = false WHERE user_id = 3');

  expect((await run()).body).toEqual({ reminders: 0, emails: { sent: 0, failed: 0 } });
});

test('a reading of another day or another person does not count', async () => {
  await addPeople(2, BY_EMAIL);
  await addReading(1, 'after_lunch', '2026-10-14');
  await addReading(2);

  await run();

  expect(sentEmails.map((email) => email.address)).toEqual(['p1@example.com']);
});

test('due times are worked out only for the zones of people who can be reminded', async () => {
  const [, ben] = await addPeople(2, { zone: 'Europe/London' });
  await pool.query("UPDATE users SET time_zone = 'Asia/Tokyo', disabled_at = now() WHERE id = $1", [
    ben,
  ]);

  const due = JSON.parse(await listDueTimes(new Date()));

  expect([...new Set(due.map((one) => one.zone))]).toEqual(['Europe/London']);
});

test('nothing for a disabled account or the owner', async () => {
  await makeOwner();
  const owner = (await pool.query("SELECT id FROM users WHERE role = 'OWNER_ADMIN'")).rows[0].id;
  await turnOn(owner, BY_EMAIL);
  const [id] = await addPeople(1, BY_EMAIL);
  await pool.query('UPDATE users SET disabled_at = now() WHERE id = $1', [id]);

  expect((await run()).body).toEqual({ reminders: 0, emails: { sent: 0, failed: 0 } });
});

test.each([
  ['the person did not choose emails', () => {}, false],
  ['the address is not confirmed', () => pool.query('UPDATE users SET email_confirmed_at = NULL'), true],
  ['this server sends no emails', () => { config.isEmailOn = false; }, true],
  ['there is no APP_URL for the link', () => { config.appOrigin = undefined; }, true],
])('no email when %s, but the reminder in the app', async (what, arrange, byEmail) => {
  await addPeople(1, { byEmail });
  await arrange();

  expect((await run()).body).toEqual({ reminders: 1, emails: { sent: 0, failed: 0 } });
});

test('no email for a reminder that was dismissed in the app already', async () => {
  await addPeople(1, BY_EMAIL);
  await addAppReminders({ now: NOW });
  await pool.query("UPDATE reminders SET state = 'dismissed'");

  await run();

  expect(sentEmails).toEqual([]);
});

test('at most 150 emails in 24 hours, also with runs at the same time', async () => {
  await addPeople(DAILY_REMINDER_EMAILS + 20, BY_EMAIL);

  expect((await run()).body.emails.sent).toBe(EMAILS_PER_RUN);
  for (let i = 0; i < 3; i += 1) await Promise.all([run(), run()]);

  expect(sentEmails).toHaveLength(DAILY_REMINDER_EMAILS);
  expect((await run()).body.emails.sent).toBe(0);
});

test('an email 24 hours ago does not count any more', async () => {
  await addPeople(1, BY_EMAIL);
  await pool.query(
    `INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at)
     SELECT 1, date '2020-01-01' + n, 'after_lunch', 'email', now(), $1::timestamptz - interval '24 hours'
     FROM generate_series(1, $2) AS n`,
    [NOW, DAILY_REMINDER_EMAILS]
  );

  expect((await run()).body.emails.sent).toBe(1);
});

test('a person gets at most 4 emails in 24 hours, also after changing the time zone', async () => {
  const slot = { isOn: true, time: '14:00' };
  const slots = Object.fromEntries(Object.keys(DEFAULT_SLOTS).map((name) => [name, slot]));
  await addPeople(1, { byEmail: true, slots });
  // 14:05 in India, and then 14:05 in zones where it is 14:00 half an hour or so later.
  await run();
  expect(sentEmails).toHaveLength(4);
  await pool.query("UPDATE users SET time_zone = 'Asia/Karachi'");
  await pool.query("UPDATE reminders SET reading_date = reading_date - 1");

  vi.setSystemTime(new Date('2026-10-15T09:05:00Z'));
  await run();

  expect(sentEmails).toHaveLength(4);
  vi.setSystemTime(new Date('2026-10-16T09:05:00Z'));
  await run();
  expect(sentEmails).toHaveLength(8);
});

const link = (token, method = 'get') =>
  request(app)[method](`/api/reminders/unsubscribe${token === undefined ? '' : `?token=${token}`}`);

test('with two addresses the link leads to the API, and its button works there', async () => {
  const client = 'https://app.example.com';
  const api = 'https://api.example.org';
  Object.assign(config, { appOrigin: undefined, apiOrigin: api, frontendOrigins: [client] });
  await addPeople(1, BY_EMAIL);

  await run();
  const url = new URL(sentEmails[0].text.match(/https:\S+/)[0]);
  expect(url.origin).toBe(api);
  const address = url.pathname + url.search;
  expect((await request(app).get(address)).status).toBe(200);
  // As a browser sends the form of that page.
  const pressed = await request(app)
    .post(address)
    .set({ Origin: api, 'Sec-Fetch-Site': 'same-origin' })
    .type('form');

  expect(pressed.status).toBe(200);
  expect(await byEmailOf(1)).toBe(false);
});

test('the link shows a button and changes nothing; the button turns only the emails off', async () => {
  await addPeople(2, BY_EMAIL);
  const token = makeUnsubscribeToken(1);

  const shown = await link(token);

  expect(shown.status).toBe(200);
  expect(shown.text).toContain(`<form method="post" action="/api/reminders/unsubscribe?token=${token}">`);
  expect(await byEmailOf(1)).toBe(true);

  // Once from the page, and again as a mail program sends it.
  const pressed = await link(token, 'post').set('Sec-Fetch-Site', 'same-origin');
  const again = await link(token, 'post').type('form').send('List-Unsubscribe=One-Click');

  expect([pressed.status, again.status]).toEqual([200, 200]);
  expect(pressed.text).toContain('Reminder emails are off');
  expect([await byEmailOf(1), await byEmailOf(2)]).toEqual([false, true]);
  const { rows } = await pool.query('SELECT is_on FROM reminder_settings WHERE user_id = 1');
  expect(rows).toEqual([{ is_on: true }]);
});

test.each([
  ['nothing', undefined],
  ['no signature', '1'],
  ['the signature of another person', `1.${makeUnsubscribeToken(2).split('.')[1]}`],
  ['a changed signature', `${makeUnsubscribeToken(1).slice(0, -2)}xx`],
  ['a number that is too large', `99999999999.${'a'.repeat(43)}`],
])('a link with %s turns nothing off', async (what, token) => {
  await addPeople(2, BY_EMAIL);

  for (const method of ['get', 'post']) {
    const response = await link(token, method);
    expect(response.status).toBe(400);
    expect(response.text).toContain('This link does not work');
  }
  expect([await byEmailOf(1), await byEmailOf(2)]).toEqual([true, true]);
});

test('a login cookie is no link, and the token of a link is no login', async () => {
  const agent = await logInAs('ann');
  await turnOn(1, BY_EMAIL);
  const { headers } = await agent
    .post('/api/auth/login')
    .send({ email: 'ann@example.com', password: 'long-enough' });
  const cookieToken = headers['set-cookie'][0].match(/=([^;]+)/)[1];

  expect((await link(cookieToken, 'post')).status).toBe(400);
  const asCookie = headers['set-cookie'][0].split('=')[0];
  const me = await request(app).get('/api/auth/me').set('Cookie', `${asCookie}=${makeUnsubscribeToken(1)}`);
  expect(me.status).toBe(401);
  expect(await byEmailOf(1)).toBe(true);
});
