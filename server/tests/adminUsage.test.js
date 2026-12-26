import { beforeEach, expect, test } from 'vitest';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

let room;
let ids;

beforeEach(async () => {
  const owner = await makeOwner();
  for (const name of ['ann', 'ben', 'cat']) await logInAs(name);
  await pool.query("UPDATE users SET shares_usage = true, usage_version = 3 WHERE name IN ('ann', 'ben')");
  const { rows } = await pool.query('SELECT name, id FROM users');
  ids = Object.fromEntries(rows.map((row) => [row.name, row.id]));
  room = await openConsole(owner);
});

// One usage entry, so many minutes ago.
function note(name, event, detail = null, minutesAgo = 0, device = 'computer') {
  return pool.query(
    `INSERT INTO events (at, kind, name, detail, user_id, browser, system, device)
     VALUES (now() - make_interval(mins => $1), 'usage', $2, $3, $4, 'chrome', 'linux', $5)`,
    [minutesAgo, event, detail, ids[name], device]
  );
}

const get = async (path) => (await room.get(`/api/admin${path}`)).body;

test('counts pages, the ways between them, visits and devices', async () => {
  // Ann: one visit of 10 minutes, and two hours before it another of one page.
  await note('ann', 'page_viewed', 'dashboard', 200);
  await note('ann', 'page_viewed', 'dashboard', 20);
  await note('ann', 'page_viewed', 'readings', 15);
  await note('ann', 'reading_added', null, 10);
  // Ben: one visit of 4 minutes, on a phone.
  await note('ben', 'page_viewed', 'dashboard', 9, 'phone');
  await note('ben', 'page_viewed', 'readings', 5, 'phone');

  const website = await get('/website');

  expect(website.views).toEqual([
    { page: 'dashboard', views: 3, people: 2 },
    { page: 'readings', views: 2, people: 2 },
  ]);
  // The first dashboard was 3 hours before the next one, so no way leads from it.
  expect(website.steps).toEqual([{ from: 'dashboard', to: 'readings', times: 2 }]);
  expect(website.visits).toEqual({ visits: 3, ofOneAction: 1, usualSeconds: 420 });
  expect(website.devices).toContainEqual({ kind: 'device', word: 'phone', people: 1 });
  expect(website.devices).toContainEqual({ kind: 'browser', word: 'chrome', people: 2 });
});

test('counts who used which feature, among those who were active', async () => {
  await note('ann', 'reading_added');
  await note('ann', 'reading_changed');
  await note('ann', 'csv_exported', 'daily');
  await note('ben', 'report_viewed', 'monthly');

  const { adoption, actions } = await get('/features');

  expect(adoption).toEqual({ active: 2, readings: 1, reports: 1, exports: 1, feedback: 0 });
  expect(actions).toContainEqual({ name: 'reading_added', detail: null, times: 1 });
  expect(actions).toContainEqual({ name: 'report_viewed', detail: 'monthly', times: 1 });
});

test('shows a week of a group only when it is over for all of it', async () => {
  // Both joined on the Monday 3 weeks ago.
  const monday = "date_trunc('week', now() AT TIME ZONE 'Asia/Kolkata') - interval '21 days'";
  await pool.query(
    `UPDATE users SET created_at = (${monday} + interval '12 hours') AT TIME ZONE 'Asia/Kolkata'
     WHERE name <> 'Owner'`
  );
  const use = (name, days) =>
    pool.query(
      `INSERT INTO events (at, kind, name, user_id, browser, system, device)
       VALUES ((${monday} + make_interval(days => $1, hours => 12)) AT TIME ZONE 'Asia/Kolkata',
         'usage', 'page_viewed', $2, 'other', 'other', 'computer')`,
      [days, ids[name]]
    );
  // The first entry must not be later than the joining.
  await pool.query(
    `INSERT INTO events (at, kind, name, browser, system, device)
     VALUES (now() - interval '40 days', 'usage', 'page_viewed', 'other', 'other', 'computer')`
  );
  await use('ann', 1);
  await use('ann', 8);
  await use('ben', 2);

  const { retention } = await get('/features');

  expect(retention).toHaveLength(1);
  expect(retention[0].people).toBe(2);
  // Week 2 ends 26 days after the Monday, so it is not over yet.
  expect(retention[0].weeks.slice(0, 2)).toEqual([2, 1]);
  expect(retention[0].weeks.slice(2)).toEqual([null, null, null, null, null, null]);
});

test('counts a person with 2 devices once among the people', async () => {
  await note('ann', 'page_viewed', 'dashboard', 0, 'phone');
  await note('ann', 'page_viewed', 'readings', 1, 'computer');

  const body = await get('/website');

  expect(body.people).toBe(1);
  expect(body.devices.filter((row) => row.kind === 'device').map((row) => row.people)).toEqual([
    1, 1,
  ]);
});

test('opening or closing the reading form is not a use of readings', async () => {
  await pool.query(`INSERT INTO events (at, kind, name, user_id, browser, system, device)
    SELECT now(), 'usage', e.name, id, 'other', 'other', 'computer'
    FROM users, (VALUES ('reading_form_opened'), ('reading_form_closed')) AS e(name)
    WHERE users.name = 'ann'`);

  const { adoption } = await get('/features');

  expect(adoption).toMatchObject({ active: 1, readings: 0 });
});
