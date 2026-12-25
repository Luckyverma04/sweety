import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner } from './ownerHelpers.js';

const me = async (agent) => (await agent.get('/api/auth/me')).body;
const choose = (agent, share) => agent.put('/api/auth/usage').send({ share });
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
