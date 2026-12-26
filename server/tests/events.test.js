import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { cleanUp } from '../src/services/cleanUp.js';
import {
  checkSizeAgain,
  flush,
  getRecordingState,
  LIMITS,
  record,
} from '../src/services/record.js';
import { fakeBrevo, getCode, sentEmails } from './fakeBrevo.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner } from './ownerHelpers.js';

const LIMITS_BEFORE = { ...LIMITS };
const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120.0 Mobile Safari/537.36';

afterEach(() => {
  Object.assign(LIMITS, LIMITS_BEFORE);
  config.isEmailOn = false;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// What is stored, without the times.
async function stored() {
  await flush();
  const { rows } = await pool.query(
    `SELECT e.kind, e.name, e.detail, u.name AS who FROM events e
     LEFT JOIN users u ON u.id = e.user_id ORDER BY e.id`
  );
  return rows.map((row) => [row.name, row.detail, row.who].filter(Boolean).join(' '));
}

const addReading = (agent, slot = 'after_lunch') =>
  agent.post('/api/readings').send({ date: '2026-07-25', slot, value: 120 });
const send = (agent, body) => agent.post('/api/events').send(body);
const logIn = (email, password = 'long-enough') =>
  request(app).post('/api/auth/login').set('User-Agent', PHONE).send({ email, password });
const choose = (agent, share) => agent.put('/api/auth/usage').send({ share, version: 2 });

async function setUp({ shares = true } = {}) {
  await makeOwner();
  const ann = await logInAs('ann');
  if (shares !== null) await choose(ann, shares);
  await flush();
  await pool.query('TRUNCATE events');
  return ann;
}

// Uses the parts of the app that note something for the server.
async function useTheApp(agent) {
  const { body } = await addReading(agent, 'after_breakfast');
  await agent
    .put(`/api/readings/${body.reading.id}`)
    .send({ date: '2026-07-25', slot: 'after_breakfast', value: 130 });
  await agent.get('/api/reports/month-to-date?date=2026-07-25');
  await agent.delete(`/api/readings/${body.reading.id}`);
  await send(agent, { name: 'page_viewed', detail: 'dashboard' });
}

const USE = [
  'reading_added ann',
  'reading_changed ann',
  'report_viewed month_to_date ann',
  'reading_deleted ann',
  'page_viewed dashboard ann',
];

test('without an owner nothing is noted, and no query is made for it', async () => {
  const ann = await logInAs('ann');
  await flush();
  const query = vi.spyOn(pool, 'query');

  await useTheApp(ann);
  await logIn('ann@example.com');
  await logIn('nobody@example.com');
  query.mockClear();
  await flush();

  expect(query).not.toHaveBeenCalled();
  expect((await send(ann, { name: 'page_viewed', detail: 'dashboard' })).status).toBe(404);
  expect(await stored()).toEqual([]);
});

test('after a yes, what a person does is stored', async () => {
  const ann = await setUp();

  await useTheApp(ann);

  expect(await stored()).toEqual(USE);
});

test.each([
  ['before the answer', null],
  ['after a no', false],
])('%s no usage is stored', async (when, shares) => {
  const ann = await setUp({ shares });

  await useTheApp(ann);

  expect(await stored()).toEqual([]);
});

test('a no stops counting at once, and deletes what was counted and nothing else', async () => {
  const ann = await setUp();
  const ben = await logInAs('ben');
  await choose(ben, true);
  await addReading(ann);
  await addReading(ben);
  await logIn('ann@example.com');
  await flush();
  // One more is still waiting in memory when the answer changes.
  await addReading(ann, 'after_dinner');

  await choose(ann, false);
  await useTheApp(ann);

  expect((await stored()).filter((line) => line.endsWith('ann'))).toEqual(['logged_in ann']);
  expect(await stored()).toContain('reading_added ben');
});

test('the database refuses usage of someone who does not share, whatever the request says', async () => {
  await setUp({ shares: false });
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  const claims = { id: rows[0].id, role: 'USER', sharesUsage: true, usageVersion: 2, hasOwner: true };

  record({ get: () => PHONE }, 'reading_added', { who: claims });

  expect(await stored()).toEqual([]);
});

test('the owner’s own use is never stored', async () => {
  await makeOwner();
  const owner = await logInOwner();
  await pool.query('UPDATE users SET shares_usage = true, usage_version = 2');

  await addReading(owner);

  expect((await stored()).filter((line) => line.startsWith('reading'))).toEqual([]);
});

test('logins, failed ones and log outs are kept without asking, with one word for each device', async () => {
  await setUp({ shares: null });

  const agent = request.agent(app);
  await agent
    .post('/api/auth/login')
    .set('User-Agent', PHONE)
    .send({ email: 'ann@example.com', password: 'long-enough' });
  await logIn('ann@example.com', 'not-the-one');
  await logIn('nobody@example.com', 'not-the-one');
  await agent.post('/api/auth/logout');
  await agent.post('/api/auth/logout');

  expect(await stored()).toEqual([
    'logged_in ann',
    'login_failed ann',
    'login_failed',
    'logged_out ann',
  ]);
  const { rows } = await pool.query('SELECT browser, system, device FROM events ORDER BY id');
  expect(rows[0]).toEqual({ browser: 'chrome', system: 'android', device: 'phone' });
});

test('registering, a refused code, a new password and a reached limit are kept', async () => {
  await makeOwner();
  config.isEmailOn = true;
  sentEmails.length = 0;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  const eve = { name: 'eve', email: 'eve@example.com', password: 'long-enough' };
  await request(app).post('/api/auth/register').send(eve);
  const code = getCode(eve.email);
  const wrong = code === '000000' ? '111111' : '000000';
  await request(app).post('/api/auth/verify-email').send({ ...eve, code: wrong });
  await request(app).post('/api/auth/verify-email').send({ ...eve, code });
  await request(app).post('/api/auth/forgot-password').send({ email: eve.email });
  // Nobody waits for this email.
  await vi.waitFor(() => expect(sentEmails).toHaveLength(2));
  const reset = getCode(eve.email);
  await request(app)
    .post('/api/auth/reset-password')
    .send({ email: eve.email, password: 'another-long-one', code: reset });

  expect(await stored()).toEqual([
    'code_refused register',
    'registered eve',
    'email_verified eve',
    'password_changed eve',
  ]);
});

test.each([
  ['an unknown name', { name: 'mood', detail: 'dashboard' }],
  ['an unknown word', { name: 'page_viewed', detail: 'secret_page' }],
  ['a path', { name: 'page_viewed', detail: '/readings?date=2026-07-25' }],
  ['a number', { name: 'page_viewed', detail: 120 }],
  ['a value on top', { name: 'page_viewed', detail: 'dashboard', value: 120 }],
  ['a long text', { name: 'page_error', detail: 'x'.repeat(5000) }],
  ['what only the server says', { name: 'logged_in' }],
  ['a reading the browser made up', { name: 'reading_added' }],
  ['a name of every object', { name: 'constructor', detail: 'dashboard' }],
  ['a word for a form, which has none', { name: 'reading_form_opened', detail: 'dashboard' }],
  ['a value with a form', { name: 'reading_form_closed', value: 120 }],
  ['a date with a form', { name: 'reading_form_opened', date: '2026-07-25' }],
  ['a theme that is not one', { name: 'theme_changed', detail: 'blue' }],
  ['a theme without a word', { name: 'theme_changed' }],
  ['another person', { name: 'page_viewed', detail: 'dashboard', user_id: 1 }],
  ['a list for a name', { name: ['reading_form_opened'] }],
  ['a list for a word', { name: 'page_viewed', detail: ['dashboard'] }],
  ['nothing', {}],
])('refuses %s, and stores nothing', async (what, body) => {
  const ann = await setUp();

  const response = await send(ann, body);

  expect(response.status).toBe(400);
  expect(await stored()).toEqual([]);
});

test('the table itself takes no digits', async () => {
  const insert = pool.query(
    `INSERT INTO events (at, kind, name, detail, browser, system, device)
     VALUES (now(), 'usage', 'page_viewed', '120', 'chrome', 'linux', 'computer')`
  );

  await expect(insert).rejects.toThrow('violates check constraint');
});

test('a request answers as usual while the events cannot be written', async () => {
  const ann = await setUp();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await pool.query('ALTER TABLE events RENAME TO events_away');

  try {
    expect((await addReading(ann)).status).toBe(201);
    await expect(flush()).resolves.toBeUndefined();
    expect((await logIn('ann@example.com')).status).toBe(200);
    await flush();
  } finally {
    await pool.query('ALTER TABLE events_away RENAME TO events');
  }

  expect(getRecordingState().notRecorded).toBeGreaterThan(0);
  expect(log).toHaveBeenCalled();
  expect(await stored()).toEqual([]);
});

test('a request answers as usual when noting itself fails', async () => {
  await setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const broken = {
    get: () => {
      throw new Error('broken');
    },
  };
  const who = { hasOwner: true };

  expect(() => record(broken, 'logged_in', { who })).not.toThrow();
});

test('one person cannot fill the list', async () => {
  const ann = await setUp();
  LIMITS.perPerson = 3;

  for (let request = 0; request < 5; request += 1) {
    await send(ann, { name: 'page_viewed', detail: 'dashboard' });
  }

  expect(await stored()).toHaveLength(3);
  expect(getRecordingState().notRecorded).toBe(2);
});

test('neither can strangers without an account', async () => {
  await makeOwner();
  LIMITS.withoutPerson = 2;

  for (let tries = 0; tries < 4; tries += 1) await logIn('nobody@example.com', 'wrong');

  expect(await stored()).toEqual(['login_failed', 'login_failed']);
});

test('refused tries at the second step cannot push out other notes', async () => {
  await setUp();
  LIMITS.refusedConsole = 2;
  const req = { get: () => '' };
  const who = { hasOwner: true };

  for (let tries = 0; tries < 4; tries += 1) {
    record(req, 'code_refused', { detail: 'console', who });
  }
  record(req, 'code_refused', { detail: 'register', who });
  await flush();

  expect(await stored()).toEqual([
    'code_refused console',
    'code_refused console',
    'code_refused register',
  ]);
  expect(getRecordingState().notRecorded).toBe(2);
});

test('a full table takes no more usage until old rows are deleted, and still takes logins', async () => {
  const ann = await setUp();
  LIMITS.tableBytes = 0;
  checkSizeAgain();
  await addReading(ann);
  await flush();

  await addReading(ann, 'after_dinner');
  await logIn('ann@example.com');

  expect(await stored()).toEqual(['reading_added ann', 'logged_in ann']);
  expect(getRecordingState().isFull).toBe(true);

  LIMITS.tableBytes = LIMITS_BEFORE.tableBytes;
  await cleanUp();
  await addReading(ann, 'morning_fasting');
  expect(await stored()).toContain('reading_added ann');
  expect(getRecordingState().isFull).toBe(false);
});

test('old events are deleted: usage after 90 days, account events after a year', async () => {
  await setUp();
  await pool.query(
    `INSERT INTO events (at, kind, name, browser, system, device)
     SELECT now() - make_interval(days => days), kind, name, 'chrome', 'linux', 'computer'
     FROM (VALUES (89, 'usage', 'young_use'), (91, 'usage', 'old_use'),
       (364, 'account', 'young_account'), (366, 'account', 'old_account')) AS e(days, kind, name)`
  );

  await cleanUp();

  expect((await stored()).sort()).toEqual(['young_account', 'young_use']);
});

test('deleting the account removes that person’s events, also the ones that still wait', async () => {
  const ann = await setUp();
  const ben = await logInAs('ben');
  await choose(ben, true);
  await addReading(ann);
  await addReading(ben);
  await flush();
  await addReading(ann, 'after_dinner');

  await ann.delete('/api/auth/account').send({ password: 'long-enough' });

  const lines = await stored();
  expect(lines.filter((line) => line.endsWith('ann'))).toEqual([]);
  expect(lines).toContain('reading_added ben');
  expect(lines).toContain('account_deleted');
  const { rows } = await pool.query(
    "SELECT count(*)::int AS rows FROM events WHERE kind = 'usage' AND user_id IS NULL"
  );
  expect(rows[0].rows).toBe(0);
});

test('what was noted is not written once the owner is gone', async () => {
  await setUp();
  await logIn('ann@example.com');

  await pool.query("UPDATE users SET role = 'USER' WHERE role = 'OWNER_ADMIN'");

  expect(await stored()).toEqual([]);
});

test('stores the theme, the form and the settings page by fixed words only', async () => {
  const ann = await setUp();

  for (const body of [
    { name: 'theme_changed', detail: 'dark' },
    { name: 'reading_form_opened' },
    { name: 'reading_form_closed' },
    { name: 'page_viewed', detail: 'settings' },
  ]) {
    expect((await send(ann, body)).status).toBe(204);
  }

  expect(await stored()).toEqual([
    'theme_changed dark ann',
    'reading_form_opened ann',
    'reading_form_closed ann',
    'page_viewed settings ann',
  ]);
});

test('a name in a list is refused, and a failed login of the same moment is kept', async () => {
  const ann = await setUp();
  await logIn('ann@example.com', 'not-the-one');

  expect((await send(ann, { name: ['reading_form_opened'] })).status).toBe(400);

  expect(await stored()).toEqual(['login_failed ann']);
});

test('a row that the database refuses does not lose the others of its batch', async () => {
  await setUp();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  const who = { id: rows[0].id, role: 'USER', sharesUsage: true, usageVersion: 2, hasOwner: true };
  const req = { get: () => PHONE };
  record(req, 'reading_added', { who });
  // Not a word: a list passes for the name it holds, and the table refuses it.
  record(req, ['reading_form_opened'], { who });
  record(req, 'login_failed', { who });

  expect(await stored()).toEqual(['reading_added ann', 'login_failed ann']);
  expect(getRecordingState().notRecorded).toBe(1);
  expect(log).toHaveBeenCalledOnce();
});

test('row by row stops at the first error that is not about the row', async () => {
  await setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  const who = { id: rows[0].id, role: 'USER', sharesUsage: true, usageVersion: 2, hasOwner: true };
  const req = { get: () => PHONE };
  record(req, 'reading_added', { who });
  record(req, ['reading_form_opened'], { who });
  record(req, 'reading_changed', { who });
  record(req, 'login_failed', { who });
  // The batch, then the first row, and then the database goes away.
  const query = pool.query.bind(pool);
  let inserts = 0;
  vi.spyOn(pool, 'query').mockImplementation((text, values) => {
    if (text.includes('INSERT INTO events') && (inserts += 1) === 3) {
      return Promise.reject(new Error('Connection terminated'));
    }
    return query(text, values);
  });

  await flush();

  expect(inserts).toBe(3);
  expect(getRecordingState().notRecorded).toBe(3);
  vi.mocked(pool.query).mockRestore();
  expect(await stored()).toEqual(['reading_added ann']);
});

test('a failed size check loses no event, and counts none twice', async () => {
  await setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  const who = { id: rows[0].id, role: 'USER', sharesUsage: true, usageVersion: 2, hasOwner: true };
  const req = { get: () => PHONE };
  record(req, 'reading_added', { who });
  record(req, ['reading_form_opened'], { who });
  checkSizeAgain();
  const query = pool.query.bind(pool);
  vi.spyOn(pool, 'query').mockImplementation((text, values) =>
    text.includes('pg_total_relation_size')
      ? Promise.reject(new Error('Connection terminated'))
      : query(text, values)
  );

  await flush();

  // Only the row that the database refused.
  expect(getRecordingState().notRecorded).toBe(1);
  vi.mocked(pool.query).mockRestore();
  expect(await stored()).toEqual(['reading_added ann']);
});

// Waits until a statement of this database waits for a row.
async function waitForLock() {
  await vi.waitFor(async () => {
    const { rows } = await pool.query(
      `SELECT 1 FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`
    );
    expect(rows).toHaveLength(1);
  });
}

test('a no that comes while a batch is being written leaves no usage behind', async () => {
  const ann = await setUp();
  await send(ann, { name: 'page_viewed', detail: 'dashboard' });
  await logIn('ann@example.com', 'not-the-one');
  // The answer No is under way: its row is changed, and not yet committed.
  const client = await pool.connect();
  let writing;
  try {
    await client.query('BEGIN');
    await client.query("UPDATE users SET shares_usage = false WHERE name = 'ann'");
    writing = flush();
    await waitForLock();
    await client.query('COMMIT');
  } finally {
    client.release();
  }
  await writing;

  expect(await stored()).toEqual(['login_failed ann']);
});

// An array of one name reads as that name, and the database then refuses its whole batch.
test.each([
  ['a name in a list', { name: ['page_viewed'], detail: 'dashboard' }],
  ['a detail in a list', { name: 'page_viewed', detail: ['dashboard'] }],
])('%s is refused, and what waits beside it is still stored', async (title, body) => {
  const ann = await setUp();
  await logIn('ann@example.com', 'wrong-password');

  const response = await send(ann, body);

  expect(response.status).toBe(400);
  expect(response.body.error.message).toBe('This is not an event.');
  expect(await stored()).toEqual(['login_failed ann']);
});
