import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';

const TODAY = '2026-10-15';
const LUNCH = { date: TODAY, slot: 'after_lunch', value: 130 };
const NOT_FOUND = { error: { field: null, message: 'This reading does not exist.' } };

let asha;

beforeEach(async () => {
  // Midnight in India, still 14 October in UTC.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T18:30:00Z') });
  asha = await logInAs('asha');
});

afterEach(() => {
  vi.useRealTimers();
});

async function add(reading, user = asha) {
  const response = await user.post('/api/readings').send(reading);
  expect(response.status).toBe(201);
  return response.body.reading;
}

async function list(query = '', user = asha) {
  const response = await user.get(`/api/readings${query}`);
  expect(response.status).toBe(200);
  return response.body.readings;
}

test('adds a reading for the logged-in user', async () => {
  const response = await asha.post('/api/readings').send(LUNCH);

  expect(response.status).toBe(201);
  expect(response.body).toEqual({ reading: { id: 1, ...LUNCH } });
  expect(await list()).toEqual([{ id: 1, ...LUNCH }]);
});

test('lists the newest date first, and each day in slot order', async () => {
  for (const slot of ['after_dinner', 'after_lunch', 'morning_fasting', 'after_breakfast']) {
    await add({ ...LUNCH, slot });
  }
  await add({ ...LUNCH, date: '2026-09-30' });
  await add({ ...LUNCH, date: '2026-10-14' });

  const readings = await list();

  expect(readings.map(({ date, slot }) => `${date} ${slot}`)).toEqual([
    '2026-10-15 morning_fasting',
    '2026-10-15 after_breakfast',
    '2026-10-15 after_lunch',
    '2026-10-15 after_dinner',
    '2026-10-14 after_lunch',
    '2026-09-30 after_lunch',
  ]);
});

test('lists one date', async () => {
  await add(LUNCH);
  const yesterday = await add({ ...LUNCH, date: '2026-10-14' });

  expect(await list('?date=2026-10-14')).toEqual([yesterday]);
  expect(await list('?date=2026-10-13')).toEqual([]);
});

test('edits all three fields and the time of the change', async () => {
  const { id } = await add(LUNCH);
  const changes = { date: '2026-10-14', slot: 'after_dinner', value: 99 };

  const response = await asha.put(`/api/readings/${id}`).send(changes);

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ reading: { id, ...changes } });
  expect(await list()).toEqual([{ id, ...changes }]);
  const { rows } = await pool.query('SELECT updated_at > created_at AS is_later FROM readings');
  expect(rows[0].is_later).toBe(true);
});

test('deletes only the chosen reading', async () => {
  const lunch = await add(LUNCH);
  const dinner = await add({ ...LUNCH, slot: 'after_dinner' });

  const response = await asha.delete(`/api/readings/${lunch.id}`);

  expect(response.status).toBe(204);
  expect(await list()).toEqual([dinner]);
});

test('a user cannot see, edit or delete the reading of another user', async () => {
  const ravi = await logInAs('ravi');
  const lunch = await add(LUNCH);

  expect(await list('', ravi)).toEqual([]);
  expect(await list(`?date=${TODAY}`, ravi)).toEqual([]);
  for (const response of [
    await ravi.put(`/api/readings/${lunch.id}`).send({ ...LUNCH, value: 99 }),
    await ravi.put(`/api/readings/${lunch.id}`).send({}),
    await ravi.delete(`/api/readings/${lunch.id}`),
  ]) {
    expect(response.status).toBe(404);
    expect(response.body).toEqual(NOT_FOUND);
  }
  expect(await list()).toEqual([lunch]);
});

test.each(['999', 'abc', '1.5', '-1', '0x1', '%00', '2147483648', '9'.repeat(400)])(
  'the id %s gives 404',
  async (id) => {
    await add(LUNCH);

    // The body is empty, so this also shows that 404 comes before the validation errors.
    const edited = await asha.put(`/api/readings/${id}`);
    const deleted = await asha.delete(`/api/readings/${id}`);

    expect(edited.status).toBe(404);
    expect(edited.body).toEqual(NOT_FOUND);
    expect(deleted.status).toBe(404);
    expect(deleted.body).toEqual(NOT_FOUND);
  }
);

test.each([
  ['get', ''],
  ['post', ''],
  ['put', '/1'],
  ['delete', '/1'],
])('%s /api/readings%s needs a login', async (method, path) => {
  const response = await request(app)[method](`/api/readings${path}`);

  expect(response.status).toBe(401);
});
