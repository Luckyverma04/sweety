import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { addReading } from '../src/services/readings.js';
import { logInAs } from './helpers.js';

const TYPES = ['daily', 'month-to-date', 'monthly'];
const DATE = '2026-10-15';
// The tables are emptied and count from 1 again before every test.
const ASHA_ID = 1;

let asha;

beforeEach(async () => {
  // Midnight in India on 16 October, still 15 October in UTC.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T18:30:00Z') });
  asha = await logInAs('asha');
});

afterEach(() => {
  vi.useRealTimers();
});

async function getReport(type, date = DATE, user = asha) {
  const response = await user.get(`/api/reports/${type}?date=${date}`);
  expect(response.status).toBe(200);
  return response.body.report;
}

test('the daily report lists its readings in slot order', async () => {
  await addReading(ASHA_ID, { date: DATE, slot: 'after_dinner', value: 101 });
  await addReading(ASHA_ID, { date: DATE, slot: 'after_lunch', value: 101 });
  await addReading(ASHA_ID, { date: DATE, slot: 'morning_fasting', value: 100 });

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
    await addReading(ASHA_ID, { date, slot: 'after_lunch', value });
  }

  expect(await getReport(type)).toMatchObject(expected);
});

test('every report needs a login', async () => {
  for (const type of TYPES) {
    const response = await request(app).get(`/api/reports/${type}?date=${DATE}`);

    expect(response.status).toBe(401);
  }
});
