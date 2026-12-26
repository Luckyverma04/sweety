import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { USAGE_VERSION as CLIENT_VERSION } from '../../client/src/usageVersion.js';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { flush, record } from '../src/services/record.js';
import { USAGE_VERSION } from '../src/utils/usageConsent.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner } from './ownerHelpers.js';

const me = async (agent) => (await agent.get('/api/auth/me')).body;
const choose = (agent, share) => agent.put('/api/auth/usage').send({ share, version: 3 });
const privacy = async () => (await request(app).get('/api/privacy')).body;

afterEach(() => {
  config.isEmailOn = false;
  config.privacyContact = undefined;
  vi.restoreAllMocks();
});

test('without an owner nobody is asked, nothing can be chosen, and /me is as before', async () => {
  const ann = await logInAs('ann');

  expect(Object.keys(await me(ann))).toEqual(['user', 'today', 'hour']);
  expect((await choose(ann, true)).status).toBe(404);
  const { rows } = await pool.query('SELECT shares_usage FROM users');
  expect(rows).toEqual([{ shares_usage: null }]);
});

test('without an owner a login asks the database once, and notes nothing', async () => {
  await logInAs('ann');
  const query = vi.spyOn(pool, 'query');

  await request(app).post('/api/auth/login').send({ email: 'ann@example.com', password: 'long-enough' });

  expect(query).toHaveBeenCalledTimes(1);
});

test('with an owner a person is asked once, and the answer stays', async () => {
  const ann = await logInAs('ann');
  await makeOwner();

  expect((await me(ann)).usage).toBe('ask');
  expect((await choose(ann, false)).status).toBe(204);
  expect((await me(ann)).usage).toBe('off');
  expect((await choose(ann, true)).status).toBe(204);
  expect((await me(ann)).usage).toBe('on');
});

test('the owner is never asked', async () => {
  await makeOwner();
  const owner = await logInOwner();

  expect((await me(owner)).usage).toBeUndefined();
  expect((await choose(owner, true)).status).toBe(404);
});

test.each([undefined, 'yes', 1, null])('%o is neither yes nor no', async (share) => {
  const ann = await logInAs('ann');
  await makeOwner();

  const response = await choose(ann, share);

  expect([response.status, response.body.error]).toEqual([
    400,
    { field: 'share', message: 'Please choose yes or no.' },
  ]);
  expect((await me(ann)).usage).toBe('ask');
});

test('a choice needs a login, and sets only the own one', async () => {
  const ann = await logInAs('ann');
  const ben = await logInAs('ben');
  await makeOwner();

  expect((await choose(request(app), true)).status).toBe(401);
  await ann.put('/api/auth/usage').send({ share: true, user_id: 2, userId: 2 });

  expect((await me(ben)).usage).toBe('ask');
});

test('the privacy page learns what this server does, without a login', async () => {
  expect(await privacy()).toEqual({
    isCollecting: false,
    isCountingOn: true,
    usageDays: 90,
    accountDays: 365,
    sendsEmails: false,
  });

  await makeOwner();
  config.isEmailOn = true;
  config.privacyContact = 'help@example.com';

  expect(await privacy()).toMatchObject({
    isCollecting: true,
    sendsEmails: true,
    contact: 'help@example.com',
  });
});

// A yes from before the list of counted things grew: the column that names the version is empty.
async function setUpOldYes() {
  const ann = await logInAs('ann');
  await makeOwner();
  await pool.query("UPDATE users SET shares_usage = true WHERE name = 'ann'");
  return ann;
}

const usageRows = async () =>
  (await pool.query("SELECT name FROM events WHERE kind = 'usage' ORDER BY id")).rows.length;

const addReading = (agent) =>
  agent.post('/api/readings').send({ date: '2026-07-25', slot: 'after_lunch', value: 120 });

test('the client and the server name the same version', () => {
  expect(CLIENT_VERSION).toBe(USAGE_VERSION);
});

test('an old yes is asked again, and nothing of usage is stored until then', async () => {
  const ann = await setUpOldYes();

  expect((await me(ann)).usage).toBe('again');
  await addReading(ann);
  await ann.post('/api/events').send({ name: 'page_viewed', detail: 'dashboard' });
  await flush();
  expect(await usageRows()).toBe(0);

  await choose(ann, true);
  expect((await me(ann)).usage).toBe('on');
  await ann.post('/api/events').send({ name: 'page_viewed', detail: 'dashboard' });
  await flush();
  expect(await usageRows()).toBe(1);
});

test('the database itself refuses usage after an old yes, whatever the request says', async () => {
  await setUpOldYes();
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  const who = { id: rows[0].id, role: 'USER', hasOwner: true, sharesUsage: true, usageVersion: 3 };

  record({ get: () => '' }, 'reading_added', { who });
  await flush();

  expect(await usageRows()).toBe(0);
});

test.each([undefined, 1, 2, '3', 4])(
  'a yes that names version %o counts only as the old yes',
  async (version) => {
    const ann = await logInAs('ann');
    await makeOwner();

    expect((await ann.put('/api/auth/usage').send({ share: true, version })).status).toBe(204);

    expect((await me(ann)).usage).toBe('again');
  }
);

test('an old yes keeps what was counted then, and a No deletes it', async () => {
  const ann = await setUpOldYes();
  await pool.query(
    `INSERT INTO events (at, kind, name, user_id, browser, system, device)
     SELECT now(), 'usage', 'reading_added', id, 'other', 'other', 'computer'
     FROM users WHERE name = 'ann'`
  );
  expect(await usageRows()).toBe(1);

  await choose(ann, false);

  expect(await usageRows()).toBe(0);
  expect((await me(ann)).usage).toBe('off');
});

test('while counting is off, an old yes is not asked about and can still be taken back', async () => {
  const ann = await setUpOldYes();
  await pool.query("INSERT INTO app_settings (name, value) VALUES ('countUsage', 'false')");

  expect((await me(ann)).usage).toBe('old');
  expect((await choose(ann, false)).status).toBe(204);
  expect((await me(ann)).usage).toBe('off');
});
