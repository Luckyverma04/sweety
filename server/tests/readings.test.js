import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { DEADLOCK, pool } from '../src/db.js';
import { addReading, updateReading } from '../src/services/readings.js';
import { SLOTS } from '../src/utils/slots.js';
import { logInAs } from './helpers.js';

const TODAY = '2026-10-15';
// The tables are emptied and count from 1 again before every test.
const TEST_USER_ID = 1;
const LUNCH = { date: TODAY, slot: 'after_lunch', value: 130 };
const FULL_DAY = { error: { field: 'date', message: 'You can add only 4 readings per day.' } };
const LUNCH_IS_USED = {
  error: { field: 'slot', message: 'You already have an After lunch reading for this date.' },
};
const NOT_FOUND = { error: { field: null, message: 'This reading does not exist.' } };

let testUser;

beforeEach(async () => {
  // Midnight in India, still 14 October in UTC.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T18:30:00Z') });
  testUser = await logInAs('test');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function add(reading, user = testUser) {
  const response = await user.post('/api/readings').send(reading);
  expect(response.status).toBe(201);
  return response.body.reading;
}

async function fillDay(date) {
  const readings = [];
  for (const slot of SLOTS) {
    readings.push(await add({ date, slot, value: 100 }));
  }
  return readings;
}

async function list(query = '', user = testUser) {
  const response = await user.get(`/api/readings${query}`);
  expect(response.status).toBe(200);
  return response.body.readings;
}

test('adds a reading for the logged-in user', async () => {
  const response = await testUser.post('/api/readings').send(LUNCH);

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

test('lists a range with its first and last day, newest first, and each day in slot order', async () => {
  for (const [date, slot] of [
    ['2026-08-31', 'after_dinner'],
    ['2026-09-01', 'after_dinner'],
    ['2026-09-01', 'morning_fasting'],
    ['2026-09-15', 'after_lunch'],
    ['2026-09-30', 'after_breakfast'],
    ['2026-10-01', 'morning_fasting'],
  ]) {
    await add({ date, slot, value: 100 });
  }

  const readings = await list('?from=2026-09-01&to=2026-09-30');

  expect(readings).toEqual([
    { id: 5, date: '2026-09-30', slot: 'after_breakfast', value: 100 },
    { id: 4, date: '2026-09-15', slot: 'after_lunch', value: 100 },
    { id: 3, date: '2026-09-01', slot: 'morning_fasting', value: 100 },
    { id: 2, date: '2026-09-01', slot: 'after_dinner', value: 100 },
  ]);
});

test('lists a full month of 31 days', async () => {
  for (let day = 1; day <= 31; day += 1) {
    for (const slot of SLOTS) {
      await addReading(TEST_USER_ID, { date: `2026-08-${String(day).padStart(2, '0')}`, slot, value: 100 });
    }
  }

  expect(await list('?from=2026-08-01&to=2026-08-31')).toHaveLength(124);
});

test.each([
  ['a range without readings', '?from=2026-09-01&to=2026-09-30'],
  ['a range that ends before it starts', '?from=2026-10-15&to=2026-10-01'],
])('%s is an empty list', async (name, query) => {
  await add(LUNCH);

  expect(await list(query)).toEqual([]);
});

test('edits all three fields and the time of the change', async () => {
  const { id } = await add(LUNCH);
  const changes = { date: '2026-10-14', slot: 'after_dinner', value: 99 };

  const response = await testUser.put(`/api/readings/${id}`).send(changes);

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ reading: { id, ...changes } });
  expect(await list()).toEqual([{ id, ...changes }]);
  const { rows } = await pool.query('SELECT updated_at > created_at AS is_later FROM readings');
  expect(rows[0].is_later).toBe(true);
});

test('deletes only the chosen reading', async () => {
  const lunch = await add(LUNCH);
  const dinner = await add({ ...LUNCH, slot: 'after_dinner' });

  const response = await testUser.delete(`/api/readings/${lunch.id}`);

  expect(response.status).toBe(204);
  expect(await list()).toEqual([dinner]);
});

test('a user cannot see, edit or delete the reading of another user', async () => {
  const otherUser = await logInAs('other');
  const lunch = await add(LUNCH);

  expect(await list('', otherUser)).toEqual([]);
  expect(await list(`?date=${TODAY}`, otherUser)).toEqual([]);
  expect(await list(`?from=2026-10-01&to=${TODAY}`, otherUser)).toEqual([]);
  for (const response of [
    await otherUser.put(`/api/readings/${lunch.id}`).send({ ...LUNCH, value: 99 }),
    await otherUser.put(`/api/readings/${lunch.id}`).send({}),
    await otherUser.delete(`/api/readings/${lunch.id}`),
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
    const edited = await testUser.put(`/api/readings/${id}`);
    const deleted = await testUser.delete(`/api/readings/${id}`);

    expect(edited.status).toBe(404);
    expect(edited.body).toEqual(NOT_FOUND);
    expect(deleted.status).toBe(404);
    expect(deleted.body).toEqual(NOT_FOUND);
  }
);

test.each([
  ['get', ''],
  ['get', '?from=2026-10-01&to=2026-10-15'],
  ['post', ''],
  ['put', '/1'],
  ['delete', '/1'],
])('%s /api/readings%s needs a login', async (method, path) => {
  const response = await request(app)[method](`/api/readings${path}`);

  expect(response.status).toBe(401);
});

test.each([
  ['morning_fasting', 'You already have a Morning (fasting) reading for this date.'],
  ['after_breakfast', 'You already have an After breakfast reading for this date.'],
  ['after_lunch', 'You already have an After lunch reading for this date.'],
  ['after_dinner', 'You already have an After dinner reading for this date.'],
])('refuses a second %s reading on the same day', async (slot, message) => {
  await add({ ...LUNCH, slot });

  const response = await testUser.post('/api/readings').send({ ...LUNCH, slot });

  expect(response.status).toBe(409);
  expect(response.body).toEqual({ error: { field: 'slot', message } });
});

test('refuses a 5th reading on the same day', async () => {
  await fillDay(TODAY);

  const response = await testUser.post('/api/readings').send(LUNCH);

  expect(response.status).toBe(409);
  expect(response.body).toEqual(FULL_DAY);
});

test("another user's readings do not fill the day", async () => {
  const otherUser = await logInAs('other');
  await fillDay(TODAY);

  await add(LUNCH, otherUser);
});

test('edits a reading on a full day without changing its slot', async () => {
  const [morning] = await fillDay(TODAY);
  const changes = { date: TODAY, slot: morning.slot, value: 99 };

  const response = await testUser.put(`/api/readings/${morning.id}`).send(changes);

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ reading: { id: morning.id, ...changes } });
});

test('refuses an edit to a slot that is already used', async () => {
  const [morning] = await fillDay(TODAY);

  const response = await testUser.put(`/api/readings/${morning.id}`).send(LUNCH);

  expect(response.status).toBe(409);
  expect(response.body).toEqual(LUNCH_IS_USED);
});

test('refuses to move a reading to a full day', async () => {
  await fillDay('2026-10-14');
  const lunch = await add(LUNCH);

  const response = await testUser
    .put(`/api/readings/${lunch.id}`)
    .send({ ...LUNCH, date: '2026-10-14' });

  expect(response.status).toBe(409);
  expect(response.body).toEqual(FULL_DAY);
  expect(await list(`?date=${TODAY}`)).toEqual([lunch]);
});

test('two requests at the same moment save one reading', async () => {
  const requests = [1, 2].map(() => testUser.post('/api/readings').send(LUNCH));
  const responses = await Promise.all(requests);

  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  expect(await list()).toHaveLength(1);
});

test('gives the duplicate message when the database finds the duplicate', async () => {
  await add(LUNCH);
  const dinner = await add({ ...LUNCH, slot: 'after_dinner' });
  const error = { status: 409, ...LUNCH_IS_USED.error };

  // The day looks empty, as it does when two requests check it at the same moment.
  const query = vi.spyOn(pool, 'query');
  query.mockResolvedValueOnce({ rows: [] });
  await expect(addReading(TEST_USER_ID, LUNCH)).rejects.toMatchObject(error);
  query.mockResolvedValueOnce({ rows: [] });
  await expect(updateReading(TEST_USER_ID, dinner.id, LUNCH)).rejects.toMatchObject(error);
});

test('gives the duplicate message when two edits wait for each other', async () => {
  const dinner = await add({ ...LUNCH, slot: 'after_dinner' });
  const deadlock = Object.assign(new Error('deadlock detected'), { code: DEADLOCK });

  // What PostgreSQL does to one of two edits that each wait for the slot of the other.
  const query = vi.spyOn(pool, 'query');
  query.mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce(deadlock);

  await expect(updateReading(TEST_USER_ID, dinner.id, LUNCH)).rejects.toMatchObject({
    status: 409,
    ...LUNCH_IS_USED.error,
  });
});

test('the update itself also checks the user', async () => {
  const { id } = await add(LUNCH);

  await expect(updateReading(TEST_USER_ID + 1, id, LUNCH)).rejects.toMatchObject({ status: 404 });
});

test('an empty body gives 400 for add and edit', async () => {
  const { id } = await add(LUNCH);
  const error = { field: 'value', message: 'Please enter a glucose value.' };

  for (const response of [
    await testUser.post('/api/readings'),
    await testUser.post('/api/readings').send({}),
    await testUser.put(`/api/readings/${id}`).send({}),
  ]) {
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error });
  }
});

test.each([
  ['95.0', 201],
  ['95.5', 400],
  ['"120"', 400],
  ['1e999', 400],
  ['NaN', 400],
])('the JSON value %s gives %i', async (value, status) => {
  const response = await testUser
    .post('/api/readings')
    .set('Content-Type', 'application/json')
    .send(`{"date":"${TODAY}","slot":"after_lunch","value":${value}}`);

  expect(response.status).toBe(status);
});

test('refuses tomorrow in APP_TIMEZONE', async () => {
  const response = await testUser.post('/api/readings').send({ ...LUNCH, date: '2026-10-16' });

  expect(response.status).toBe(400);
  expect(response.body).toEqual({
    error: { field: 'date', message: 'Date cannot be in the future.' },
  });
});

test.each([
  ['date=', 'Please enter a valid date.'],
  ['date=2026-02-30', 'Please enter a valid date.'],
  ['date=2026-10-14&date=2026-10-15', 'Please enter a valid date.'],
  ['date=2026-10-16', 'Date cannot be in the future.'],
  ['from=2026-10-01', 'Please enter a valid date.'],
  ['to=2026-10-15', 'Please enter a valid date.'],
  ['from=&to=2026-10-15', 'Please enter a valid date.'],
  ['from=2026-02-30&to=2026-10-15', 'Please enter a valid date.'],
  ['from=2026-10-01&to=2026-02-30', 'Please enter a valid date.'],
  ['from=2026-10-01&from=2026-10-02&to=2026-10-15', 'Please enter a valid date.'],
  ['from=2026-10-01&to=2026-10-16', 'Date cannot be in the future.'],
])('refuses the list for ?%s', async (query, message) => {
  const response = await testUser.get(`/api/readings?${query}`);

  expect(response.status).toBe(400);
  expect(response.body).toEqual({ error: { field: 'date', message } });
});
