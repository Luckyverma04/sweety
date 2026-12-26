import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { cleanUp } from '../src/services/cleanUp.js';
import { flush } from '../src/services/record.js';
import { removeOwner } from '../src/services/ownerAccount.js';
import { fakeBrevo, getCode, sentEmails } from './fakeBrevo.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

afterEach(() => {
  config.isEmailOn = false;
  vi.unstubAllGlobals();
});

let owner;
let ann;
let room;

beforeEach(async () => {
  owner = await makeOwner();
  ann = await logInAs('ann');
  room = await openConsole(owner);
});

const set = (name, value) => room.put('/api/admin/settings').send({ name, value });
const me = async () => (await ann.get('/api/auth/me')).body;
const register = () =>
  request(app)
    .post('/api/auth/register')
    .send({ name: 'eve', email: 'eve@example.com', password: 'long-enough' });

async function count(sql) {
  const { rows } = await pool.query(`SELECT count(*)::int AS rows FROM ${sql}`);
  return rows[0].rows;
}

test('closes and opens new accounts, and writes both down', async () => {
  expect((await set('registrationOpen', false)).status).toBe(204);
  expect((await register()).body.error.message).toBe('New accounts are closed at the moment.');
  expect((await register()).status).toBe(403);

  await set('registrationOpen', true);

  expect((await register()).status).toBe(201);
  expect(await count("audit_log WHERE action = 'setting_changed'")).toBe(2);
});

test('with counting off, nothing is counted and nobody is asked, and a No still deletes', async () => {
  const ben = await logInAs('ben');
  await ann.put('/api/auth/usage').send({ share: true, version: 3 });
  await ann.get('/api/reports/daily?date=2026-07-25');
  await flush();
  await set('countUsage', false);

  await ann.get('/api/reports/daily?date=2026-07-25');
  await ann.post('/api/events').send({ name: 'page_viewed', detail: 'readings' });
  await flush();

  expect(await count("events WHERE kind = 'usage'")).toBe(1);
  expect((await ben.get('/api/auth/me')).body.usage).toBeUndefined();
  expect((await me()).usage).toBe('on');
  await ann.put('/api/auth/usage').send({ share: false });
  expect(await count("events WHERE kind = 'usage'")).toBe(0);
});

test('tells a page only what differs from the standard', async () => {
  expect((await me()).settings).toBeUndefined();

  await set('message', '  Down on Sunday  ');
  await set('csvExport', false);

  expect((await me()).settings).toEqual({ message: 'Down on Sunday', isCsvOff: true });
});

test.each([
  ['an unknown name', 'emailsOn', true],
  ['a text for a switch', 'registrationOpen', 'no'],
  ['another number of days', 'usageDays', 1],
  ['a long message', 'message', 'x'.repeat(201)],
  ['a name of every object', 'constructor', true],
])('refuses %s', async (what, name, value) => {
  const response = await set(name, value);

  expect(response.status).toBe(400);
  expect(await count('app_settings')).toBe(0);
});

test('keeps old entries as long as the owner says, and the privacy page says the same', async () => {
  await pool.query(
    `INSERT INTO events (at, kind, name, browser, system, device)
     SELECT now() - interval '40 days', kind, name, 'other', 'other', 'computer'
     FROM (VALUES ('usage', 'old_use'), ('account', 'old_account')) AS e(kind, name)`
  );
  await set('usageDays', 30);
  await set('accountDays', 180);

  await cleanUp();

  expect(await count("events WHERE name = 'old_use'")).toBe(0);
  expect(await count("events WHERE name = 'old_account'")).toBe(1);
  const { body } = await request(app).get('/api/privacy');
  expect(body).toMatchObject({ usageDays: 30, accountDays: 180, isCountingOn: true });
});

test('removing the owner removes the settings, so new accounts are open again', async () => {
  await set('registrationOpen', false);

  await removeOwner(owner.id);

  expect(await count('app_settings')).toBe(0);
  expect((await register()).status).toBe(201);
});

test('what was noted before counting was switched off is not written', async () => {
  await ann.put('/api/auth/usage').send({ share: true, version: 3 });
  await ann.post('/api/events').send({ name: 'page_viewed', detail: 'dashboard' });

  await set('countUsage', false);
  await flush();

  expect(await count("events WHERE kind = 'usage'")).toBe(0);
});

test('a stored value that is not allowed counts as the standard one', async () => {
  await pool.query(`INSERT INTO app_settings (name, value)
    VALUES ('usageDays', '"ninety"'), ('accountDays', '-1')`);
  await pool.query(
    `INSERT INTO events (at, kind, name, browser, system, device)
     VALUES (now() - interval '91 days', 'usage', 'old_use', 'other', 'other', 'computer')`
  );

  await cleanUp();

  expect(await count("events WHERE name = 'old_use'")).toBe(0);
  const { body } = await request(app).get('/api/privacy');
  expect(body).toMatchObject({ usageDays: 90, accountDays: 365 });
});

test('closed means closed also for someone who still waits for a code', async () => {
  config.isEmailOn = true;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  const eve = { name: 'eve', email: 'eve@example.com', password: 'long-enough' };
  await request(app).post('/api/auth/register').send(eve);
  await set('registrationOpen', false);
  const emails = sentEmails.length;

  const answers = [
    await request(app)
      .post('/api/auth/verify-email')
      .send({ ...eve, code: getCode(eve.email) }),
    await request(app).post('/api/auth/login').send(eve),
  ];

  for (const response of answers) {
    expect(response.status).toBe(403);
    expect(response.body.error.message).toBe('New accounts are closed at the moment.');
  }
  expect(sentEmails).toHaveLength(emails);
  expect(await count("users WHERE name = 'eve'")).toBe(0);
});
