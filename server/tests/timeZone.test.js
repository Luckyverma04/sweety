import { afterEach, expect, test, vi } from 'vitest';
import { pool } from '../src/db.js';
import { getUserToday, isTimeZone } from '../src/utils/dates.js';
import { logInAs } from './helpers.js';

afterEach(() => {
  vi.useRealTimers();
});

// 11:00 UTC on 15 October: already the 16th in Kiritimati (UTC+14), still the 15th in Pago Pago
// (UTC-11) and in India.
const AT = new Date('2026-10-15T11:00:00Z');

// Only the clock is faked, so that the database and the requests run as usual.
const setClock = (date) => vi.useFakeTimers({ toFake: ['Date'], now: date });

const setZone = (zone) => pool.query('UPDATE users SET time_zone = $1', [zone]);

const reading = (date, value = 120) => ({ date, slot: 'after_lunch', value });
const me = async (agent) => (await agent.get('/api/auth/me')).body;

test.each([
  ['Pacific/Kiritimati', '2026-10-16'],
  ['Pacific/Pago_Pago', '2026-10-15'],
  [null, '2026-10-15'],
])('today of a person with the zone %s is %s', (timeZone, today) => {
  expect(getUserToday({ timeZone }, AT)).toBe(today);
});

test.each([
  ['Europe/London', true],
  ['UTC', true],
  ['Mars/Olympus', false],
  ['+05:30', false],
  ['', false],
  [null, false],
  [5, false],
])('%o is a time zone: %s', (name, isKnown) => {
  expect(isTimeZone(name)).toBe(isKnown);
});

test("a person's own zone decides today for /me, new readings, lists and reports", async () => {
  setClock(AT);
  const ann = await logInAs('ann');

  expect((await me(ann)).today).toBe('2026-10-15');
  expect((await ann.post('/api/readings').send(reading('2026-10-16'))).status).toBe(400);
  expect((await ann.get('/api/reports/daily?date=2026-10-16')).status).toBe(400);

  await setZone('Pacific/Kiritimati');

  expect(await me(ann)).toMatchObject({ today: '2026-10-16', hour: 1 });
  expect((await ann.get('/api/reports/daily?date=2026-10-16')).status).toBe(200);
  expect((await ann.get('/api/readings?date=2026-10-16')).status).toBe(200);
  expect((await ann.post('/api/readings').send(reading('2026-10-16'))).status).toBe(201);
  expect((await ann.post('/api/readings').send(reading('2026-10-17'))).status).toBe(400);
});

test('after a move west a reading can be seen, corrected and deleted, but no new date is in the future', async () => {
  setClock(AT);
  const ann = await logInAs('ann');
  await setZone('Pacific/Kiritimati');
  const { body } = await ann.post('/api/readings').send(reading('2026-10-16'));
  const { id } = body.reading;
  const earlier = await ann.post('/api/readings').send(reading('2026-09-30'));
  await setZone('Pacific/Pago_Pago');

  expect((await ann.get('/api/readings?date=2026-10-16')).body.readings).toHaveLength(1);
  expect((await ann.get('/api/readings?from=2026-10-01&to=2026-10-16')).body.readings).toHaveLength(1);
  expect((await ann.get('/api/reports/daily?date=2026-10-16')).body.report.count).toBe(1);
  expect((await ann.get('/api/readings?date=2026-10-17')).status).toBe(400);
  expect((await ann.put(`/api/readings/${id}`).send(reading('2026-10-16', 130))).status).toBe(200);
  expect((await ann.put(`/api/readings/${id}`).send(reading('2026-10-17'))).status).toBe(400);
  // Nor can a reading of an earlier day be moved to that day, also into a free slot.
  const moved = await ann
    .put(`/api/readings/${earlier.body.reading.id}`)
    .send({ ...reading('2026-10-16'), slot: 'after_dinner' });
  expect(moved.body.error).toEqual({ field: 'date', message: 'Date cannot be in the future.' });
  const added = await ann.post('/api/readings').send({ ...reading('2026-10-16'), slot: 'after_dinner' });
  expect(added.body.error).toEqual({ field: 'date', message: 'Date cannot be in the future.' });
  expect((await ann.delete(`/api/readings/${id}`)).status).toBe(204);
  expect((await ann.get('/api/readings?date=2026-10-16')).status).toBe(400);
});

test('/me names the last day to look at, only while it is after today', async () => {
  setClock(AT);
  const ann = await logInAs('ann');
  await setZone('Pacific/Kiritimati');
  const { body } = await ann.post('/api/readings').send(reading('2026-10-16'));
  expect(await me(ann)).not.toHaveProperty('lastDay');

  await setZone('Pacific/Pago_Pago');
  expect(await me(ann)).toMatchObject({ today: '2026-10-15', lastDay: '2026-10-16' });

  await ann.delete(`/api/readings/${body.reading.id}`);
  expect(await me(ann)).not.toHaveProperty('lastDay');
});

test("another person's later reading opens no day", async () => {
  setClock(AT);
  const ann = await logInAs('ann');
  await setZone('Pacific/Kiritimati');
  await ann.post('/api/readings').send(reading('2026-10-16'));
  const ben = await logInAs('ben');

  expect((await ben.get('/api/readings?date=2026-10-16')).status).toBe(400);
});
