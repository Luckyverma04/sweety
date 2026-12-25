import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { flush } from '../src/services/record.js';
import { changeOwnerPassword } from '../src/services/ownerAccount.js';
import { getStep, makeCode } from '../src/utils/totp.js';
import { codeNow, cookiesOf, logInOwner, makeOwner, openConsole, OWNER } from './ownerHelpers.js';

const WRONG = { error: { field: null, message: 'The password or the code is wrong.' } };
const LOCKED = 'Too many attempts. Please try again in a few minutes.';
const LOGIN_AGAIN = { error: { field: 'login', message: 'Please confirm that it is you.' } };

let owner;
let diary;

beforeEach(async () => {
  owner = await makeOwner();
  await pool.query('UPDATE owner_login SET last_step = 0');
  diary = await logInOwner();
});

afterEach(() => vi.restoreAllMocks());

const open = (details, agent = diary) =>
  agent.post('/api/admin/login').send({ password: OWNER.password, code: codeNow(owner), ...details });
const wrongCode = () => String((Number(codeNow(owner)) + 500_000) % 1_000_000).padStart(6, '0');
const statuses = (responses) => responses.map((response) => response.status);
const look = (agent = diary) => agent.get('/api/admin/session');

async function readLogin() {
  const { rows } = await pool.query('SELECT * FROM owner_login');
  return rows[0];
}

test('the password and the code of now open the console for 10 confirmed minutes', async () => {
  const before = Date.now();

  const response = await open();

  expect(response.status).toBe(200);
  const minutes = (new Date(response.body.confirmedUntil) - before) / 60_000;
  expect(minutes).toBeGreaterThan(9.9);
  expect(minutes).toBeLessThan(10.1);
  expect((await look()).body).toEqual(response.body);
  const { rows } = await pool.query('SELECT action, user_id, detail FROM audit_log ORDER BY id');
  expect(rows.at(-1)).toEqual({ action: 'console_opened', user_id: owner.id, detail: 'code' });
});

test.each([false, true])('the cookie is only for the console, in production %s', async (isLive) => {
  const wasProduction = config.isProduction;
  config.isProduction = isLive;

  const [cookie] = (await open()).headers['set-cookie'];
  config.isProduction = wasProduction;

  expect(cookie).toMatch(/^owner=[\w-]{43};/);
  expect(cookie).toContain('Path=/api/admin');
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('SameSite=Strict');
  expect(cookie.includes('Secure')).toBe(isLive);
  const token = cookie.slice('owner='.length, cookie.indexOf(';'));
  const { rows } = await pool.query('SELECT * FROM owner_sessions');
  expect(JSON.stringify(rows)).not.toContain(token);
});

test.each([
  ['a wrong password', { password: 'long-enough-but-wrong' }],
  ['no password', { password: undefined }],
  ['a password that is not text', { password: ['a long owner password'] }],
  ['a wrong code', { code: '000' }],
  ['no code', { code: undefined }],
  ['a code that is a number', { code: 123456 }],
])('%s gets the one message', async (name, details) => {
  const response = await open(details);

  expect([response.status, response.body]).toEqual([400, WRONG]);
  expect(response.headers['set-cookie']).toBeUndefined();
});

test('a code of two steps ago is refused, one of the step before is accepted', async () => {
  expect((await open({ code: codeNow(owner, -2) })).status).toBe(400);
  expect((await open({ code: codeNow(owner, -1) })).status).toBe(200);
});

test('a wrong password uses up no code', async () => {
  const code = codeNow(owner);
  await open({ code, password: 'long-enough-but-wrong' });

  expect((await open({ code })).status).toBe(200);
});

test('a code works once, also when it is sent 40 times at the same moment', async () => {
  const code = codeNow(owner);

  const responses = await Promise.all(Array.from({ length: 40 }, () => open({ code })));

  expect(statuses(responses).filter((status) => status === 200)).toHaveLength(1);
  await pool.query('UPDATE owner_login SET tries = 0');
  expect((await open({ code })).status).toBe(400);
  // Nor can an older one be used after it.
  expect((await open({ code: makeCode(owner.key, getStep() - 1) })).status).toBe(400);
});

test('of 100 guesses at the same moment, 5 are compared', async () => {
  const compare = vi.spyOn(bcrypt, 'compare');

  const responses = await Promise.all(Array.from({ length: 100 }, () => open({ code: wrongCode() })));

  expect(compare).toHaveBeenCalledTimes(5);
  expect(statuses(responses).filter((status) => status === 400)).toHaveLength(5);
  expect(statuses(responses).filter((status) => status === 429)).toHaveLength(95);
});

test('after 5 wrong tries even the right ones wait 15 minutes', async () => {
  for (let i = 0; i < 5; i += 1) await open({ code: wrongCode() });

  const locked = await open();

  expect([locked.status, locked.body.error.message]).toEqual([429, LOCKED]);
  await pool.query("UPDATE owner_login SET tried_at = now() - interval '14 minutes'");
  expect((await open()).status).toBe(429);
  await pool.query("UPDATE owner_login SET tried_at = now() - interval '16 minutes'");
  expect((await open()).status).toBe(200);
  expect((await readLogin()).tries).toBe(0);
});

test('a right code starts the count again', async () => {
  for (let i = 0; i < 4; i += 1) await open({ code: wrongCode() });
  expect((await open()).status).toBe(200);

  for (let i = 0; i < 4; i += 1) await open({ code: wrongCode() });

  expect((await open({ code: codeNow(owner, 1) })).status).toBe(200);
});

test('a recovery code works once in place of the phone, also 20 times at once', async () => {
  const code = owner.recoveryCodes[0].toLowerCase().replace(/(.{4})/g, '$1 ');

  const responses = await Promise.all(Array.from({ length: 20 }, () => open({ code })));

  expect(statuses(responses).filter((status) => status === 200)).toHaveLength(1);
  await pool.query('UPDATE owner_login SET tries = 0');
  expect((await open({ code })).status).toBe(400);
  expect((await readLogin()).recovery_hashes).toHaveLength(7);
});

test('when JWT_SECRET has changed, no app code works but a recovery code does', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await pool.query("UPDATE owner_login SET totp_secret = 'AAAA' || substr(totp_secret, 5)");

  expect((await open()).status).toBe(400);
  expect((await open({ code: owner.recoveryCodes[1] })).status).toBe(200);
  expect(log.mock.calls[0][0]).toContain('new phone');
});

test.each([
  ['15 minutes without use', "UPDATE owner_sessions SET used_at = now() - interval '16 minutes'"],
  ['4 hours', "UPDATE owner_sessions SET started_at = now() - interval '241 minutes'"],
])('the session ends after %s', async (name, statement) => {
  await open();
  await pool.query(statement);

  const response = await look();

  expect([response.status, response.body]).toEqual([403, LOGIN_AGAIN]);
});

test('use keeps the session open', async () => {
  await open();
  await pool.query("UPDATE owner_sessions SET used_at = now() - interval '14 minutes'");
  expect((await look()).status).toBe(200);
  const { rows } = await pool.query(
    "SELECT used_at > now() - interval '1 minute' AS is_new FROM owner_sessions"
  );

  expect(rows).toEqual([{ is_new: true }]);
});

test('"Lock" ends the session, also for a copy of the cookie', async () => {
  const cookies = cookiesOf(await open());
  const login = await request(app).post('/api/auth/login').send(OWNER);
  expect(cookies).toContain('owner=');

  const locked = await diary.post('/api/admin/logout');

  expect(locked.status).toBe(204);
  expect(locked.headers['set-cookie'][0]).toContain('owner=;');
  expect((await look()).status).toBe(403);
  const again = await request(app)
    .get('/api/admin/session')
    .set('Cookie', `${cookiesOf(login)}; ${cookies}`);
  expect(again.status).toBe(403);
});

test('a new password ends the session', async () => {
  await open();

  await changeOwnerPassword(owner.id, 'another long password');

  expect((await look()).status).toBe(404);
});

test('the diary log out ends the way into the console', async () => {
  const login = await request(app).post('/api/auth/login').send(OWNER);
  const response = await request(app)
    .post('/api/admin/login')
    .set('Cookie', cookiesOf(login))
    .send({ password: OWNER.password, code: codeNow(owner) });
  const both = `${cookiesOf(login)}; ${cookiesOf(response)}`;
  await request(app).post('/api/auth/logout').set('Cookie', cookiesOf(login));

  const after = await request(app).get('/api/admin/session').set('Cookie', both);

  expect(after.status).toBe(404);
});

test('a code from the last 10 minutes is confirmed again, with one from the phone', async () => {
  const agent = await openConsole(owner);
  await pool.query("UPDATE owner_sessions SET confirmed_at = now() - interval '11 minutes'");

  const used = await agent.post('/api/admin/confirm').send({ code: codeNow(owner) });
  const confirmed = await agent.post('/api/admin/confirm').send({ code: codeNow(owner, 1) });

  expect([used.status, used.body.error.message]).toEqual([
    400,
    'That code is wrong or was used already.',
  ]);
  expect(confirmed.status).toBe(200);
  expect(new Date(confirmed.body.confirmedUntil) - Date.now()).toBeGreaterThan(9 * 60_000);
});

test('/me tells only the owner that there is an owner', async () => {
  const me = await diary.get('/api/auth/me');
  const login = await request(app).post('/api/auth/login').send(OWNER);

  const expected = { id: owner.id, name: 'Owner', email: OWNER.email, isOwner: true };
  expect(me.body.user).toEqual(expected);
  expect(login.body.user).toEqual(expected);
});

async function refused() {
  await flush();
  const { rows } = await pool.query(
    "SELECT detail, user_id FROM events WHERE name = 'code_refused' ORDER BY id"
  );
  return rows;
}

test('writes down each refused try at the second step, also while it is locked', async () => {
  for (let tries = 0; tries < 6; tries += 1) await open({ code: wrongCode() });

  const rows = await refused();

  expect(rows).toHaveLength(6);
  expect(rows[0]).toEqual({ detail: 'console', user_id: expect.any(Number) });
});

test('writes down a refused code in an open console, and no right one', async () => {
  await open({});
  expect(await refused()).toEqual([]);

  await diary.post('/api/admin/confirm').send({ code: wrongCode() });

  expect(await refused()).toHaveLength(1);
});
