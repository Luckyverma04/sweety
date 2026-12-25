import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { cleanUp } from '../src/services/cleanUp.js';
import { flush } from '../src/services/record.js';
import { getToday, readRange } from '../src/utils/dates.js';
import { describeJourney, MOST_ENTRIES } from '../src/utils/journey.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner, openConsole } from './ownerHelpers.js';

let owner;
let room;
let ann;
let annId;

beforeEach(async () => {
  owner = await makeOwner();
  ann = await logInAs('ann');
  await ann.put('/api/auth/usage').send({ share: true, version: 2 });
  annId = (await pool.query("SELECT id FROM users WHERE name = 'ann'")).rows[0].id;
  room = await openConsole(owner);
  await flush();
  await pool.query('TRUNCATE events');
});

// One entry at a time in India, such as '2026-06-10 23:50'.
function note(when, name, detail = null, { userId = annId, device = 'computer' } = {}) {
  const kind = ['logged_in', 'logged_out', 'login_failed'].includes(name) ? 'account' : 'usage';
  return pool.query(
    `INSERT INTO events (at, kind, name, detail, user_id, browser, system, device)
     VALUES ($1::timestamp AT TIME ZONE 'Asia/Kolkata', $2, $3, $4, $5, 'chrome', 'linux', $6)`,
    [when, kind, name, detail, userId, device]
  );
}

const page = (when, detail) => note(when, 'page_viewed', detail);
const ask = (query = 'from=2026-06-10&to=2026-06-10', id = annId) =>
  room.get(`/api/admin/users/${id}/journey?${query}`);
const journey = async (query) => (await ask(query)).body;

test('cuts visits after 30 quiet minutes, and gives each its first and last page', async () => {
  await note('2026-06-10 09:00:00', 'logged_in');
  await page('2026-06-10 09:00:05', 'dashboard');
  await page('2026-06-10 09:01:05', 'readings');
  await note('2026-06-10 09:31:04', 'theme_changed', 'dark', { device: 'phone' });
  await page('2026-06-10 10:01:04', 'privacy');

  const { visits, summary } = await journey();

  expect(visits.map((visit) => visit.steps.map((step) => step.name))).toEqual([
    ['page_viewed'],
    ['logged_in', 'page_viewed', 'page_viewed', 'theme_changed'],
  ]);
  expect(visits[1]).toMatchObject({
    entryPage: 'dashboard',
    exitPage: 'readings',
    estimatedSeconds: 1864,
    isReturn: false,
    devices: [
      { browser: 'chrome', system: 'linux', device: 'computer' },
      { browser: 'chrome', system: 'linux', device: 'phone' },
    ],
  });
  // One entry alone says nothing about how long the visit was.
  expect(visits[0]).toMatchObject({ estimatedSeconds: null, isReturn: true });
  expect(summary).toMatchObject({ visits: 2, activeDays: 1, returnVisits: 1, pageViews: 3 });
});

test('estimates the time on a page to the next page or log out, and not for the last one', async () => {
  await page('2026-06-10 09:00:00', 'dashboard');
  await note('2026-06-10 09:00:10', 'reading_form_opened');
  await note('2026-06-10 09:00:40', 'reading_added');
  await page('2026-06-10 09:02:00', 'readings');
  await note('2026-06-10 09:25:00', 'csv_exported', 'daily');
  await note('2026-06-10 09:50:00', 'reading_deleted');
  await page('2026-06-10 09:55:00', 'report_daily');
  await note('2026-06-10 09:56:00', 'logged_out');
  await page('2026-06-10 09:57:00', 'privacy');

  const { visits, pages } = await journey();

  expect(visits[0].pages).toEqual([
    { page: 'dashboard', estimatedSeconds: 120 },
    // 53 minutes, of which 30 are counted.
    { page: 'readings', estimatedSeconds: 1800 },
    { page: 'report_daily', estimatedSeconds: 60 },
    { page: 'privacy', estimatedSeconds: null },
  ]);
  expect(pages).toContainEqual({ page: 'privacy', views: 1, estimatedSeconds: null, timedViews: 0 });
});

test('a visit over midnight is one visit, of the day on which it started', async () => {
  await page('2026-06-09 23:50:00', 'dashboard');
  await page('2026-06-10 00:10:00', 'readings');
  await page('2026-06-10 23:45:00', 'privacy');
  await page('2026-06-11 00:05:00', 'dashboard');

  const tenth = await journey();
  const ninth = await journey('from=2026-06-09&to=2026-06-09');

  expect(tenth.visits.map((visit) => visit.pages.map((one) => one.page))).toEqual([
    ['privacy', 'dashboard'],
  ]);
  expect(ninth.visits.map((visit) => visit.pages.map((one) => one.page))).toEqual([
    ['dashboard', 'readings'],
  ]);
});

test('gives 20 visits at a time, and a page never cuts one in two', async () => {
  for (let hour = 0; hour < 22; hour += 1) {
    const two = String(hour).padStart(2, '0');
    await page(`2026-06-10 ${two}:00:00`, 'dashboard');
    await page(`2026-06-10 ${two}:10:00`, 'readings');
  }

  const first = await journey();
  const second = await journey(`from=2026-06-10&to=2026-06-10&before=${first.visits.at(-1).id}`);

  expect([first.visits.length, first.hasMore]).toEqual([20, true]);
  expect([second.visits.length, second.hasMore]).toEqual([2, false]);
  const all = [...first.visits, ...second.visits];
  expect(new Set(all.map((visit) => visit.id)).size).toBe(22);
  expect(all.every((visit) => visit.pages.length === 2)).toBe(true);
  // The summary is of the whole range, on every page.
  expect(second.summary).toEqual(first.summary);
  expect(first.summary.visits).toBe(22);
});

test('counts the way from page to page, within a visit only', async () => {
  for (const [time, detail] of [
    ['09:00', 'dashboard'],
    ['09:01', 'readings'],
    ['09:02', 'dashboard'],
    ['09:03', 'readings'],
    ['12:00', 'privacy'],
  ]) {
    await page(`2026-06-10 ${time}`, detail);
  }

  const { flow, entryPages, exitPages } = await journey();

  expect(flow).toEqual([
    { from: 'dashboard', to: 'readings', times: 2 },
    { from: 'readings', to: 'dashboard', times: 1 },
  ]);
  expect(entryPages).toEqual([
    { page: 'dashboard', times: 1 },
    { page: 'privacy', times: 1 },
  ]);
  expect(exitPages).toEqual([
    { page: 'readings', times: 1 },
    { page: 'privacy', times: 1 },
  ]);
});

test('says what was opened and not saved, and marks where each thing comes from', async () => {
  await note('2026-06-10 09:00', 'reading_form_opened');
  await note('2026-06-10 09:01', 'reading_added');
  await note('2026-06-10 12:00', 'reading_form_opened');
  await note('2026-06-10 12:01', 'reading_form_closed');
  // Saved earlier in this visit, then opened again and left.
  await note('2026-06-10 15:00', 'reading_changed');
  await note('2026-06-10 15:01', 'reading_form_opened');

  const { visits, features, summary } = await journey();

  expect(visits.map((visit) => visit.isFormLeft)).toEqual([true, true, false]);
  expect(summary).toMatchObject({ visitsWithFormLeft: 2, featuresObserved: 1 });
  expect(features[0]).toEqual({
    feature: 'reading_form',
    opened: { source: 'browser', times: 3 },
    completed: { source: 'confirmed', times: 2 },
    closedUnsaved: { source: 'browser', times: 1 },
    isObserved: true,
  });
  expect(visits[2].steps.map((step) => step.source)).toEqual(['browser', 'confirmed']);
  // Nothing seen is null, never 0.
  expect(features.find((one) => one.feature === 'feedback')).toEqual({
    feature: 'feedback',
    completed: { source: 'confirmed', times: null },
    isObserved: false,
  });
});

test.each([
  ['no', false, 'no', false],
  ['an old yes', null, 'asked again', false],
])('for %s it says that usage is not collected, and shows security entries', async (...row) => {
  const [, share, answer, isCollected] = row;
  if (share === false) await ann.put('/api/auth/usage').send({ share });
  else await pool.query('UPDATE users SET usage_version = NULL');
  await note('2026-06-10 09:00', 'logged_in');
  await note('2026-06-10 09:05', 'logged_out');

  const { usage, visits, summary } = await journey();

  expect(usage).toEqual({ answer, isCollected });
  expect(visits[0].steps.map((step) => step.name)).toEqual(['logged_in', 'logged_out']);
  expect(summary).toMatchObject({ visits: 1, pageViews: null, featuresObserved: 0 });
});

test('a failed login is counted, and makes no visit', async () => {
  await note('2026-06-10 09:00', 'login_failed');

  const { visits, summary } = await journey();

  expect(visits).toEqual([]);
  expect(summary).toMatchObject({ visits: null, failedLogins: 1 });
});

test('shows only that person, and nothing but the words that were stored', async () => {
  const ben = await logInAs('ben');
  await ben.put('/api/auth/usage').send({ share: true, version: 2 });
  await pool.query('TRUNCATE events');
  await ann.post('/api/readings').send({ date: '2026-06-01', slot: 'after_lunch', value: 137 });
  // Ann cannot write into another person's journey.
  const forged = { name: 'page_viewed', detail: 'dashboard', userId: 3, user_id: 3 };
  expect((await ann.post('/api/events').send(forged)).status).toBe(400);
  await ben.post('/api/events').send({ name: 'page_viewed', detail: 'readings' });
  await flush();

  const body = await journey(`to=${getToday()}`);

  expect(body.visits.flatMap((visit) => visit.steps.map((step) => step.name))).toEqual([
    'reading_added',
  ]);
  // Without the times of the entries, whose milliseconds can be 137 by chance.
  const rest = JSON.stringify(body).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '');
  expect(rest).not.toMatch(/137|after_lunch|2026-06-01/);
});

test('is only for the owner who passed the second step, and is written down', async () => {
  const address = `/api/admin/users/${annId}/journey`;

  expect((await request(app).get(address)).status).toBe(404);
  expect((await ann.get(address)).status).toBe(404);
  expect((await (await logInOwner()).get(address)).status).toBe(403);
  expect((await ask('', owner.id)).status).toBe(404);
  expect((await ask('', 999)).status).toBe(404);
  expect((await ask('')).status).toBe(200);
  expect((await ask('')).status).toBe(200);

  const { rows } = await pool.query(
    "SELECT user_id FROM audit_log WHERE action = 'activity_opened'"
  );
  expect(rows).toEqual([{ user_id: annId }]);
});

test.each([
  ['from=2026-02-30', 'date', 'Please enter a valid date.'],
  ['from=2026-06-01&from=2026-06-02', 'date', 'Please enter a valid date.'],
  ["to=2026-06-10';--", 'date', 'Please enter a valid date.'],
  ['to=2999-01-01', 'date', 'Date cannot be in the future.'],
  ['from=2026-06-11&to=2026-06-10', 'from', 'The first day must not be after the last day.'],
  ['from=2026-03-10&to=2026-06-10', 'from', 'Please choose 92 days or fewer.'],
])('refuses %s', async (query, field, message) => {
  const response = await ask(query);

  expect([response.status, response.body.error]).toEqual([400, { field, message }]);
});

test('without dates it takes the last 30 days, and 92 days are the most', () => {
  expect(readRange({}, '2026-06-30')).toEqual({ from: '2026-06-01', to: '2026-06-30' });
  expect(readRange({ to: '2026-03-01' }, '2026-06-30').from).toBe('2026-01-31');
  expect(readRange({ from: '2026-03-31', to: '2026-06-30' }, '2026-06-30').from).toBe('2026-03-31');
});

test('a deleted account has no journey, and leaves no entry behind', async () => {
  await ann.post('/api/events').send({ name: 'reading_form_opened' });
  await flush();

  expect((await ann.delete('/api/auth/account').send({ password: 'long-enough' })).status).toBe(204);

  expect((await ask('')).status).toBe(404);
  const { rows } = await pool.query('SELECT name FROM events WHERE user_id = $1', [annId]);
  expect(rows).toEqual([]);
});

test('entries past their time are gone from the journey too', async () => {
  const insert = `INSERT INTO events (at, kind, name, user_id, browser, system, device)
    SELECT now() - make_interval(days => $1), 'usage', 'reading_added', $2, 'other', 'other',
      'computer'`;
  await pool.query(insert, [91, annId]);
  await pool.query(insert, [1, annId]);

  await cleanUp();

  const all = (await pool.query('SELECT 1 FROM events WHERE user_id = $1', [annId])).rows;
  expect(all).toHaveLength(1);
  expect((await journey('')).summary.visits).toBe(1);
});

// So many entries a second apart, ending at 09:00, and one visit of two entries before them.
async function noteMany(many) {
  await page('2026-06-10 01:00:00', 'privacy');
  await pool.query(
    `INSERT INTO events (at, kind, name, user_id, browser, system, device)
     SELECT '2026-06-10 09:00+05:30'::timestamptz - make_interval(secs => $2::int - n), 'usage',
       'reading_added', $1, 'other', 'other', 'computer'
     FROM generate_series(1, $2::int) AS n`,
    [annId, many]
  );
}

test('counts at most 20,000 entries, leaves out the cut visit and says so', async () => {
  await page('2026-06-10 00:59:00', 'dashboard');
  await noteMany(MOST_ENTRIES - 1);

  const { isCut, summary, visits } = await journey();

  // The visit of 00:59 and 01:00 lost its first entry to the limit, so none of it is counted.
  expect(isCut).toBe(true);
  expect(summary).toMatchObject({ visits: 1, pageViews: null });
  expect(visits[0].steps.length + visits[0].moreSteps).toBe(MOST_ENTRIES - 1);
});

test('the only visit, when its start was cut off, has no entry page and is no return', () => {
  const at = Date.parse('2026-06-10T10:00:00Z');
  const entry = (id, page) => ({
    id,
    at: at + id * 1000,
    day: '2026-06-10',
    name: 'page_viewed',
    detail: page,
  });
  const range = { from: '2026-06-10', to: '2026-06-10', firstEntryAt: at - 86_400_000 };

  const cut = describeJourney([entry(1, 'readings'), entry(2, 'settings')], {
    ...range,
    isCut: true,
  });

  expect(cut.visits[0]).toMatchObject({
    startedEarlier: true,
    isReturn: false,
    entryPage: null,
    exitPage: 'settings',
  });
  expect(cut.summary.returnVisits).toBeNull();
  expect(cut.entryPages).toEqual([]);
});

test('with exactly 20,000 entries nothing is cut', async () => {
  await noteMany(MOST_ENTRIES - 1);

  const { isCut, summary } = await journey();

  expect(isCut).toBe(false);
  expect(summary).toMatchObject({ visits: 2, pageViews: 1 });
});
