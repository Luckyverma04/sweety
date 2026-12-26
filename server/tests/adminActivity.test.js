import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { flush } from '../src/services/record.js';
import { getToday } from '../src/utils/dates.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

let owner;
let room;
let ids;

beforeEach(async () => {
  owner = await makeOwner();
  for (const name of ['ann', 'ben', 'cat']) await logInAs(name);
  await flush();
  await pool.query('TRUNCATE events');
  await pool.query("UPDATE users SET shares_usage = true, usage_version = 2 WHERE name IN ('ann', 'ben')");
  const { rows } = await pool.query('SELECT name, id FROM users');
  ids = Object.fromEntries(rows.map((row) => [row.name, row.id]));
  room = await openConsole(owner);
  await flush();
  await pool.query('TRUNCATE events');
});

// One entry, so many days ago.
function note(name, event, { daysAgo = 0, device = 'computer', kind = 'usage', detail } = {}) {
  return pool.query(
    `INSERT INTO events (at, kind, name, detail, user_id, browser, system, device)
     VALUES (now() - make_interval(days => $1), $2, $3, $4, $5, 'chrome', 'linux', $6)`,
    [daysAgo, kind, event, detail ?? null, ids[name] ?? null, device]
  );
}

const get = async (path) => (await room.get(`/api/admin${path}`)).body;
const lines = ({ events }) => events.map((event) => `${event.userName} ${event.name}`);

test('lists what everyone did, the newest first, and filters it', async () => {
  await note('ann', 'reading_added', { daysAgo: 10 });
  await note('ann', 'logged_in', { kind: 'account', device: 'phone' });
  await note('ben', 'report_viewed', { detail: 'daily' });

  expect(lines(await get('/events'))).toEqual([
    'ben report_viewed',
    'ann logged_in',
    'ann reading_added',
  ]);
  expect(lines(await get('/events?days=7'))).toEqual(['ben report_viewed', 'ann logged_in']);
  expect(lines(await get('/events?kind=usage'))).toEqual(['ben report_viewed', 'ann reading_added']);
  expect(lines(await get('/events?device=phone'))).toEqual(['ann logged_in']);
  expect(lines(await get(`/events?user=${ids.ben}`))).toEqual(['ben report_viewed']);
  // A filter that does not exist filters nothing.
  expect(lines(await get("/events?kind=x'&days=4&device=%00"))).toHaveLength(3);
});

test('gives 50 at a time', async () => {
  await pool.query(
    `INSERT INTO events (at, kind, name, user_id, browser, system, device)
     SELECT now(), 'usage', 'reading_added', $1, 'other', 'other', 'computer'
     FROM generate_series(1, 60)`,
    [ids.ann]
  );

  const first = await get('/events');
  const rest = await get(`/events?before=${first.events.at(-1).id}`);

  expect([first.events.length, first.hasMore]).toEqual([50, true]);
  expect([rest.events.length, rest.hasMore]).toEqual([10, false]);
});

test('looking at one person is written down, once an hour for each', async () => {
  const opened = async () => {
    const { rows } = await pool.query(
      "SELECT user_id FROM audit_log WHERE action = 'activity_opened' ORDER BY id"
    );
    return rows.map((row) => row.user_id);
  };

  await get('/events');
  expect(await opened()).toEqual([]);
  await get(`/events?user=${ids.ann}`);
  await get(`/events?user=${ids.ann}&days=7`);
  await get(`/events?user=${ids.ben}`);

  expect(await opened()).toEqual([ids.ann, ids.ben]);
});

test('has no activity of the owner or of nobody', async () => {
  for (const id of [owner.id, 999999, 'x']) {
    expect((await room.get(`/api/admin/events?user=${id}`)).status).toBe(404);
  }
});

test('the overview counts users, and as active only usage', async () => {
  await note('ann', 'reading_added');
  await note('ann', 'reading_added');
  await note('ben', 'page_viewed', { daysAgo: 3, detail: 'readings' });
  await note('ben', 'page_viewed', { daysAgo: 20, detail: 'readings' });
  // A login is kept without asking, so it says nothing about who uses the app.
  await note('cat', 'logged_in', { kind: 'account' });

  const overview = await get('/overview?days=7');

  expect(overview).toMatchObject({
    users: 3,
    newThisWeek: 3,
    sharing: 2,
    activeToday: 1,
    activeWeek: 2,
    activeMonth: 2,
    needs: { failedLogins: { accounts: 0, most: null }, failedEmails: 0, serverErrors: 0, openFeedback: 0, isFull: false },
  });
  expect(overview.perDay.map((row) => row.people)).toEqual([0, 0, 0, 1, 0, 0, 1]);
  expect(overview.perDay.at(-1).day).toBe(getToday());
});

test('an account with many failed logins needs a look', async () => {
  for (let tries = 0; tries < 5; tries += 1) {
    await request(app).post('/api/auth/login').send({ email: 'ann@example.com', password: 'no' });
  }
  await flush();

  const { needs } = await get('/overview');

  expect(needs.failedLogins).toEqual({ accounts: 1, most: 5 });
});

test("says which entry is the owner's own, so that it gets no link", async () => {
  await pool.query(
    `INSERT INTO events (at, kind, name, user_id, browser, system, device)
     SELECT now(), 'account', 'logged_in', id, 'other', 'other', 'computer'
     FROM users WHERE role = 'OWNER_ADMIN'`
  );

  const { body } = await room.get('/api/admin/events');

  expect(body.events[0].isOwner).toBe(true);
});
