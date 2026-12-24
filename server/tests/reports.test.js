import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { addReading } from '../src/services/readings.js';
import { SLOTS } from '../src/utils/slots.js';
import { logInAs } from './helpers.js';

const TYPES = ['daily', 'month-to-date', 'monthly'];
const DATE = '2026-10-15';
// The tables are emptied and count from 1 again before every test.
const TEST_USER_ID = 1;
const OTHER_USER_ID = 2;

let testUser;

beforeEach(async () => {
  // Midnight in India on 16 October, still 15 October in UTC.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T18:30:00Z') });
  testUser = await logInAs('test');
});

afterEach(() => {
  vi.useRealTimers();
});

async function getReport(type, date = DATE, user = testUser) {
  const response = await user.get(`/api/reports/${type}?date=${date}`);
  expect(response.status).toBe(200);
  return response.body.report;
}

test('the daily report lists its readings in slot order', async () => {
  await addReading(TEST_USER_ID, { date: DATE, slot: 'after_dinner', value: 101 });
  await addReading(TEST_USER_ID, { date: DATE, slot: 'after_lunch', value: 101 });
  await addReading(TEST_USER_ID, { date: DATE, slot: 'morning_fasting', value: 100 });

  expect(await getReport('daily')).toEqual({
    from: DATE,
    to: DATE,
    highest: 101,
    lowest: 100,
    average: 100.7,
    count: 3,
    readings: [
      { id: 3, date: DATE, slot: 'morning_fasting', value: 100 },
      { id: 2, date: DATE, slot: 'after_lunch', value: 101 },
      { id: 1, date: DATE, slot: 'after_dinner', value: 101 },
    ],
  });
});

// The first and last day of each range, and the days just outside.
const VALUES = {
  '2026-08-31': 600,
  '2026-09-01': 100,
  '2026-09-30': 111,
  '2026-10-01': 120,
  '2026-10-14': 130,
  '2026-10-15': 140,
  '2026-10-16': 40,
};

test.each([
  ['daily', { highest: 140, lowest: 140, average: 140, count: 1, readings: [{ date: DATE }] }],
  ['month-to-date', { highest: 140, lowest: 120, average: 130, count: 3 }],
  ['monthly', { highest: 111, lowest: 100, average: 105.5, count: 2 }],
])('the %s report counts only the readings in its range', async (type, expected) => {
  for (const [date, value] of Object.entries(VALUES)) {
    await addReading(TEST_USER_ID, { date, slot: 'after_lunch', value });
  }

  expect(await getReport(type)).toMatchObject(expected);
});

test('every report needs a login', async () => {
  for (const type of TYPES) {
    const response = await request(app).get(`/api/reports/${type}?date=${DATE}`);

    expect(response.status).toBe(401);
  }
});

test.each([
  ['daily', { from: DATE, to: DATE, readings: [] }],
  ['month-to-date', { from: '2026-10-01', to: DATE }],
  ['monthly', { from: '2026-09-01', to: '2026-09-30' }],
])('the %s report is empty without readings', async (type, rest) => {
  expect(await getReport(type)).toEqual({
    highest: null,
    lowest: null,
    average: null,
    count: 0,
    ...rest,
  });
});

test.each([
  [[100, 101, 101], 100.7],
  [[100, 100, 100, 101], 100.3], // exactly 100.25
  [[110], 110],
])('the average of %j is %d', async (values, average) => {
  for (const [index, value] of values.entries()) {
    await addReading(TEST_USER_ID, { date: DATE, slot: SLOTS[index], value });
  }

  expect((await getReport('daily')).average).toBe(average);
});

test("another user's readings are not counted", async () => {
  const otherUser = await logInAs('other');
  for (const date of ['2026-09-30', DATE]) {
    await addReading(TEST_USER_ID, { date, slot: 'after_lunch', value: 100 });
    await addReading(OTHER_USER_ID, { date, slot: 'after_lunch', value: 200 });
  }

  for (const type of TYPES) {
    expect(await getReport(type)).toMatchObject({ highest: 100, lowest: 100 });
    expect(await getReport(type, DATE, otherUser)).toMatchObject({ highest: 200, lowest: 200 });
  }
});

test.each([
  ['', 'Please enter a valid date.'],
  ['date=', 'Please enter a valid date.'],
  ['date=2026-02-30', 'Please enter a valid date.'],
  ['date=2026-10-14&date=2026-10-15', 'Please enter a valid date.'],
  ['date=2026-10-17', 'Date cannot be in the future.'],
])('every report refuses ?%s', async (query, message) => {
  for (const type of TYPES) {
    const response = await testUser.get(`/api/reports/${type}?${query}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: { field: 'date', message } });
  }
});

test('accepts today in APP_TIMEZONE', async () => {
  expect(await getReport('daily', '2026-10-16')).toMatchObject({ from: '2026-10-16', count: 0 });
});

test('an unknown report gives 404', async () => {
  const response = await testUser.get(`/api/reports/yearly?date=${DATE}`);

  expect(response.status).toBe(404);
  expect(response.body).toEqual({
    error: { field: null, message: 'This address does not exist.' },
  });
});
