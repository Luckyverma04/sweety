import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { cleanUp } from '../src/services/cleanUp.js';
import { flush } from '../src/services/record.js';
import { DEFAULT_SLOTS } from '../src/utils/reminderTimes.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner } from './ownerHelpers.js';
import { listStored, turnOn } from './reminderHelpers.js';

// 15:00 on 15 October in India: the times 07:00, 09:30 and 14:00 have passed.
const AFTERNOON = new Date('2026-10-15T09:30:00Z');

let ann;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: AFTERNOON });
  ann = await logInAs('ann');
});

afterEach(() => {
  vi.useRealTimers();
});

const list = async (agent = ann, query = '') => (await agent.get(`/api/reminders${query}`)).body;
const me = async (agent = ann) => (await agent.get('/api/auth/me')).body;
const readSettings = async () => (await ann.get('/api/reminders/settings')).body;
const save = (changes, agent = ann) =>
  agent.put('/api/reminders/settings').send({
    isOn: true,
    byEmail: false,
    timeZone: null,
    slots: DEFAULT_SLOTS,
    ...changes,
  });
const setClock = (time) => vi.setSystemTime(new Date(time));

test('reminders are off at first, with the suggested times', async () => {
  expect(await readSettings()).toEqual({
    settings: { isOn: false, byEmail: false, timeZone: null, slots: DEFAULT_SLOTS },
    defaultTimeZone: 'Asia/Kolkata',
    emailState: 'off',
  });
  expect(Object.values(DEFAULT_SLOTS).map((slot) => slot.time)).toEqual([
    '07:00',
    '09:30',
    '14:00',
    '21:00',
  ]);
  expect(await list()).toEqual({ reminders: [], hasMore: false, unread: 0 });
  expect(await me()).not.toHaveProperty('unreadReminders');
  expect(await listStored()).toEqual([]);
});

test.each([
  [{}, 'unconfirmed'],
  [{ reminderSecret: undefined }, 'off'],
  [{ appOrigin: undefined }, 'off'],
  [{ isEmailOn: false }, 'off'],
])('a server set up for emails, but for %o, says %s', async (missing, emailState) => {
  const before = { ...config };
  Object.assign(config, {
    isEmailOn: true,
    reminderSecret: 'a'.repeat(32),
    appOrigin: 'https://sweety.example.com',
    ...missing,
  });

  expect((await readSettings()).emailState).toBe(emailState);
  Object.assign(config, before);
});

test('saved settings come back, and the time zone decides today', async () => {
  const slots = { ...DEFAULT_SLOTS, after_dinner: { isOn: false, time: '23:30' } };
  setClock('2026-10-15T11:00:00Z');

  const response = await save({ byEmail: true, timeZone: 'Pacific/Kiritimati', slots });

  expect(response.status).toBe(200);
  expect(response.body.settings).toEqual({
    isOn: true,
    byEmail: true,
    timeZone: 'Pacific/Kiritimati',
    slots,
  });
  expect((await me()).today).toBe('2026-10-16');
  expect((await save({ timeZone: '' })).body.settings.timeZone).toBeNull();
  expect((await me()).today).toBe('2026-10-15');
});

test.each([
  [{ isOn: 'yes' }, 'isOn', 'Please choose on or off.'],
  [{ byEmail: 1 }, 'byEmail', 'Please choose on or off.'],
  [{ timeZone: 'Mars/Olympus' }, 'timeZone', 'Please choose a valid time zone.'],
  [{ timeZone: undefined }, 'timeZone', 'Please choose a valid time zone.'],
  [{ slots: null }, 'morning_fasting', 'Please choose on or off.'],
  [
    { slots: { ...DEFAULT_SLOTS, after_lunch: { isOn: true, time: '14:15' } } },
    'after_lunch',
    'Please choose a time in steps of 30 minutes.',
  ],
])('%o is refused', async (changes, field, message) => {
  const response = await save(changes);

  expect([response.status, response.body.error]).toEqual([400, { field, message }]);
  expect((await readSettings()).settings.isOn).toBe(false);
});

test('a time that had passed when reminders were turned on gives none', async () => {
  await save();

  expect((await list()).reminders).toEqual([]);
  setClock('2026-10-15T15:30:00Z');
  expect((await list()).reminders.map((reminder) => reminder.slot)).toEqual(['after_dinner']);
});

test('saving the same settings again keeps what is due', async () => {
  setClock('2026-10-14T00:00:00Z');
  await save();
  setClock(AFTERNOON);
  await save();

  expect((await list()).reminders).toHaveLength(3);
});

test.each([
  ['the time of a slot', { slots: { ...DEFAULT_SLOTS, after_lunch: { isOn: true, time: '13:00' } } }],
  ['the emails', { byEmail: true }],
  ['the time zone', { timeZone: 'Asia/Calcutta' }],
])('after a change of %s, a time that has passed gives none', async (name, changes) => {
  setClock('2026-10-14T00:00:00Z');
  await save();
  setClock(AFTERNOON);
  await save(changes);

  expect((await list()).reminders).toEqual([]);
});

test('opening the app makes the missed reminders of today once, without the recorded slots', async () => {
  await turnOn(1);
  await ann.post('/api/readings').send({ date: '2026-10-15', slot: 'after_breakfast', value: 120 });

  expect(await me()).toMatchObject({ unreadReminders: 2, reminderSlots: DEFAULT_SLOTS });
  const { reminders, unread } = await list();

  expect(unread).toBe(2);
  expect(reminders).toEqual([
    {
      id: expect.any(Number),
      date: '2026-10-15',
      slot: 'after_lunch',
      dueAt: '2026-10-15T08:30:00.000Z',
      time: '14:00',
      state: 'unread',
      snoozedUntil: null,
      snoozedTime: null,
    },
    expect.objectContaining({ slot: 'morning_fasting', state: 'unread' }),
  ]);
  expect(await listStored()).toHaveLength(2);
});

test('a reminder whose reading is added later is not unread any more', async () => {
  await turnOn(1);
  expect((await me()).unreadReminders).toBe(3);

  await ann.post('/api/readings').send({ date: '2026-10-15', slot: 'after_lunch', value: 120 });

  expect((await me()).unreadReminders).toBe(2);
  expect((await list()).reminders[0]).toMatchObject({ slot: 'after_lunch', state: 'recorded' });
});

test('read, dismiss and "in 1 hour", and then all read', async () => {
  await turnOn(1);
  const [lunch, breakfast, morning] = (await list()).reminders;

  expect((await ann.post(`/api/reminders/${lunch.id}/snooze`)).body).toEqual({
    snoozedUntil: '2026-10-15T10:30:00.000Z',
  });
  expect((await list()).reminders[0].snoozedTime).toBe('16:00');
  expect((await ann.post(`/api/reminders/${breakfast.id}/dismiss`)).status).toBe(204);
  expect((await list()).unread).toBe(1);
  expect((await list()).reminders.map((reminder) => reminder.state)).toEqual([
    'snoozed',
    'dismissed',
    'unread',
  ]);

  await ann.post('/api/reminders/read-all');
  setClock('2026-10-15T10:30:00Z');

  // The snooze is over, so it is unread again. The others stay as they were.
  expect((await list()).reminders.map((reminder) => reminder.state)).toEqual([
    'unread',
    'dismissed',
    'read',
  ]);
  expect((await ann.post(`/api/reminders/${lunch.id}/read`)).status).toBe(204);
  await ann.post(`/api/reminders/${breakfast.id}/read`);
  await ann.post(`/api/reminders/${morning.id}/read`);
  expect((await list()).reminders.map((reminder) => reminder.state)).toEqual([
    'read',
    'dismissed',
    'read',
  ]);
});

test('the list has pages of 20', async () => {
  await pool.query(
    `INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at)
     SELECT 1, date '2026-09-01' + n, 'after_lunch', 'app', timestamptz '2026-09-01' + n * interval '1 day', now()
     FROM generate_series(0, 24) AS n`
  );

  const first = await list();
  const second = await list(ann, '?page=2');

  expect([first.reminders.length, first.hasMore]).toEqual([20, true]);
  expect([second.reminders.length, second.hasMore]).toEqual([5, false]);
  expect(first.reminders[0].date).toBe('2026-09-25');
  expect(second.reminders.at(-1).date).toBe('2026-09-01');
});

test("nobody can see or change another person's reminders or settings", async () => {
  await turnOn(1);
  const [{ id }] = (await list()).reminders;
  const ben = await logInAs('ben');

  expect((await list(ben)).reminders).toEqual([]);
  for (const action of ['read', 'dismiss', 'snooze']) {
    const response = await ben.post(`/api/reminders/${id}/${action}`);
    expect([response.status, response.body.error.message]).toEqual([
      404,
      'This reminder does not exist.',
    ]);
  }
  await ben.post('/api/reminders/read-all');
  await save({ isOn: false, user_id: 1 }, ben);

  expect((await list()).unread).toBe(3);
  expect((await readSettings()).settings.isOn).toBe(true);
});

test.each(['0', '-1', 'abc', '99999999999'])('there is no reminder %s', async (id) => {
  expect((await ann.post(`/api/reminders/${id}/read`)).status).toBe(404);
});

test('it all needs a login, and does not exist for the owner', async () => {
  expect((await request(app).get('/api/reminders')).status).toBe(401);
  await makeOwner();
  const owner = await logInOwner();

  expect((await owner.get('/api/reminders/settings')).status).toBe(404);
  expect((await owner.get('/api/reminders')).status).toBe(404);
});

test('deleting the account deletes its settings and reminders', async () => {
  await turnOn(1);
  await list();

  await ann.delete('/api/auth/account').send({ password: 'long-enough' });

  const { rows } = await pool.query(
    'SELECT user_id FROM reminders UNION ALL SELECT user_id FROM reminder_settings'
  );
  expect(rows).toEqual([]);
});

test('reminders are kept for 30 days', async () => {
  vi.useRealTimers();
  await pool.query(
    `INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at) VALUES
       (1, '2026-09-01', 'after_lunch', 'app', now(), now() - interval '31 days'),
       (1, '2026-09-02', 'after_lunch', 'email', now(), now() - interval '29 days')`
  );

  await cleanUp();

  const { rows } = await pool.query('SELECT reading_date FROM reminders');
  expect(rows).toEqual([{ reading_date: '2026-09-02' }]);
});

test('a yes to the list without reminders counts nothing, and is asked again', async () => {
  await makeOwner();
  await ann.put('/api/auth/usage').send({ share: true, version: 3 });
  // As the journey of a person alone left it: a yes to version 2.
  await pool.query('UPDATE users SET usage_version = 2');
  await flush();
  await pool.query('TRUNCATE events');

  expect((await me()).usage).toBe('again');
  await save({});
  await ann.post('/api/events').send({ name: 'page_viewed', detail: 'settings' });
  await flush();

  expect((await pool.query("SELECT name FROM events WHERE kind = 'usage'")).rows).toEqual([]);
});

test('counts what is done with reminders only after a yes', async () => {
  await makeOwner();
  const ben = await logInAs('ben');
  await ann.put('/api/auth/usage').send({ share: true, version: 3 });
  // A yes from before the list grew: nothing is counted for Ben.
  await ben.put('/api/auth/usage').send({ share: true });

  for (const agent of [ann, ben]) {
    await save({}, agent);
    await save({}, agent);
    await save({ isOn: false }, agent);
  }
  await pool.query(
    `INSERT INTO reminders (user_id, reading_date, slot, channel, due_at, created_at)
     VALUES (1, '2026-10-15', 'after_lunch', 'app', now(), now())`
  );
  const id = (await pool.query('SELECT id FROM reminders')).rows[0].id;
  for (const action of ['read', 'snooze', 'dismiss']) await ann.post(`/api/reminders/${id}/${action}`);
  await flush();

  const { rows } = await pool.query(
    "SELECT name, user_id FROM events WHERE name LIKE 'reminder%' ORDER BY id"
  );
  expect(rows).toEqual(
    [
      'reminders_turned_on',
      'reminders_turned_off',
      'reminder_read',
      'reminder_snoozed',
      'reminder_dismissed',
    ].map((name) => ({ name, user_id: 1 }))
  );
});
