import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { removeOwner } from '../src/services/ownerAccount.js';
import { writeSeen } from '../src/services/seenLogins.js';
import { fakeBrevo, getCode } from './fakeBrevo.js';
import { logInAs } from './helpers.js';
import { makeOwner } from './ownerHelpers.js';

const ANN = { email: 'ann@example.com', password: 'long-enough' };
const PHONE = 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36';

afterEach(() => {
  config.isEmailOn = false;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function readLogins() {
  const { rows } = await pool.query('SELECT * FROM logins ORDER BY started_at');
  return rows;
}

async function makeOld() {
  await writeSeen();
  await pool.query("UPDATE logins SET seen_at = now() - interval '6 minutes'");
}

const isSeenNow = async () => Date.now() - (await readLogins())[0].seen_at < 60_000;

test('without an owner, no login is noted', async () => {
  const ann = await logInAs('ann');
  await ann.get('/api/auth/me');
  await writeSeen();

  expect(await readLogins()).toEqual([]);
});

test('with an owner, a login is noted with its device and nothing else about it', async () => {
  await logInAs('ann');
  await makeOwner();

  const response = await request(app).post('/api/auth/login').set('User-Agent', PHONE).send(ANN);

  const [login] = await readLogins();
  expect(login).toMatchObject({ browser: 'chrome', system: 'android', device: 'phone' });
  expect(login.password_version).toBe(0);
  const days = (login.expires_at - login.started_at) / (24 * 60 * 60 * 1000);
  expect(days).toBeCloseTo(7, 1);
  const token = response.headers['set-cookie'][0].split(/[=;]/)[1];
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
  expect(login.login_id).toBe(payload.jti);
  expect(JSON.stringify(login)).not.toContain('Mozilla');
  expect(JSON.stringify(login)).not.toContain(token);
});

test('the login after the code from the email is noted too', async () => {
  await makeOwner();
  config.isEmailOn = true;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  const bob = { name: 'Bob', email: 'bob@example.com', password: 'long-enough' };
  await request(app).post('/api/auth/register').send(bob);

  await request(app)
    .post('/api/auth/verify-email')
    .send({ ...bob, code: getCode(bob.email) });

  expect(await readLogins()).toHaveLength(1);
});

test('expired logins leave the list at the next login', async () => {
  await makeOwner();
  const ann = await logInAs('ann');
  await pool.query("UPDATE logins SET expires_at = now() - interval '1 second'");

  await ann.post('/api/auth/login').send(ANN);

  expect(await readLogins()).toHaveLength(1);
});

test('a list that cannot be written stops no login', async () => {
  await makeOwner();
  await logInAs('ann');
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await pool.query('ALTER TABLE logins RENAME TO logins_away');

  try {
    const response = await request(app).post('/api/auth/login').send(ANN);
    expect(response.status).toBe(200);
    await request(app).get('/api/auth/me').set('Cookie', response.headers['set-cookie'][0]);
    await writeSeen();
    expect(log.mock.calls.map((call) => call[0])).toEqual([
      'A login is not in the list:',
      'Cannot write when logins were last used:',
    ]);
  } finally {
    await pool.query('ALTER TABLE logins_away RENAME TO logins');
  }
});

test('the last use is written later, and only when the old one is 5 minutes old', async () => {
  await makeOwner();
  const ann = await logInAs('ann');
  await makeOld();

  await ann.get('/api/auth/me');
  expect(await isSeenNow()).toBe(false);
  await writeSeen();
  expect(await isSeenNow()).toBe(true);

  await pool.query("UPDATE logins SET seen_at = now() - interval '4 minutes'");
  await ann.get('/api/auth/me');
  await writeSeen();
  expect(await isSeenNow()).toBe(false);
});

test('removing the owner empties the list', async () => {
  const owner = await makeOwner();
  await logInAs('ann');

  await removeOwner(owner.id);

  expect(await readLogins()).toEqual([]);
});
