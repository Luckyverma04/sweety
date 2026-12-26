import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { fakeBrevo, getCode, getEmails, sentEmails } from './fakeBrevo.js';
import { logInAs } from './helpers.js';

const ANN = { email: 'ann@example.com', password: 'long-enough' };
const NOBODY = 'nobody@example.com';
const NEW_PASSWORD = 'another-password';
const WRONG_CODE = {
  error: { field: 'code', message: 'This code is wrong or has expired. Check it, or send a new one.' },
};

const hash = bcrypt.hash;
let ann;
let log;

beforeEach(async () => {
  config.isEmailOn = true;
  // The lowest cost bcrypt allows, to keep the tests fast.
  vi.spyOn(bcrypt, 'hash').mockImplementation((password) => hash.call(bcrypt, password, 4));
  sentEmails.length = 0;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  log = vi.spyOn(console, 'error').mockImplementation(() => {});
  ann = await logInAs('ann');
});

afterEach(() => {
  config.isEmailOn = false;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const post = (path, body) => request(app).post(`/api/auth/${path}`).send(body);
const login = (password) => post('login', { ...ANN, password });
const forgot = (email = ANN.email) => post('forgot-password', { email });
const reset = (code, details) =>
  post('reset-password', { email: ANN.email, code, password: NEW_PASSWORD, ...details });
const change = (code, by = 1) => String((Number(code) + by) % 1_000_000).padStart(6, '0');
const statuses = (responses) => responses.map((response) => response.status).sort();

// The answer does not wait for the email, so the test has to.
async function requestCode() {
  await forgot();
  await vi.waitFor(() => expect(getCode(ANN.email)).toBeDefined());
  return getCode(ANN.email);
}

test('the code from the email sets a new password, and the readings stay', async () => {
  await ann.post('/api/readings').send({ date: '2026-10-15', slot: 'after_lunch', value: 130 });

  const response = await reset(await requestCode());

  expect(response.status).toBe(204);
  expect(response.headers['set-cookie']).toBeUndefined();
  expect((await login(ANN.password)).status).toBe(401);
  expect((await login(NEW_PASSWORD)).status).toBe(200);
  const { rows } = await pool.query('SELECT user_id, value FROM readings');
  expect(rows).toEqual([{ user_id: 1, value: 130 }]);
});

test('a new password ends every old login, and new logins work at once', async () => {
  const otherDevice = request.agent(app);
  await otherDevice.post('/api/auth/login').send(ANN);
  const ben = await logInAs('ben');
  // A login from before this change has no version in it.
  const oldToken = jwt.sign({ userId: 1 }, config.jwtSecret);
  const withOldToken = () => request(app).get('/api/auth/me').set('Cookie', `token=${oldToken}`);
  expect((await withOldToken()).status).toBe(200);

  await reset(await requestCode());

  expect((await ann.get('/api/auth/me')).status).toBe(401);
  expect((await otherDevice.get('/api/readings')).status).toBe(401);
  expect((await withOldToken()).status).toBe(401);
  expect((await ben.get('/api/auth/me')).status).toBe(200);
  await ann.post('/api/auth/login').send({ ...ANN, password: NEW_PASSWORD });
  expect((await ann.get('/api/auth/me')).status).toBe(200);
});

test('a login with the old password at the moment of the change does not survive', async () => {
  const code = await requestCode();
  const compare = bcrypt.compare;
  // The password is compared before the change, and the cookie is made after it.
  vi.spyOn(bcrypt, 'compare').mockImplementationOnce(async (...args) => {
    const isRight = await compare.apply(bcrypt, args);
    await reset(code);
    return isRight;
  });

  const response = await login(ANN.password);

  expect(response.status).toBe(200);
  const [cookie] = response.headers['set-cookie'];
  expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(401);
});

test('the owner is told about the new password', async () => {
  await reset(await requestCode());

  await vi.waitFor(() => expect(getEmails(ANN.email)).toHaveLength(2));
  expect(getEmails(ANN.email)[1].subject).toBe('Your Sweety password was changed');
});

test('one code with 10 new passwords at once sets exactly one', async () => {
  const code = await requestCode();
  const passwords = Array.from({ length: 10 }, (_, i) => `new-password-${i}`);

  const responses = await Promise.all(passwords.map((password) => reset(code, { password })));

  expect(statuses(responses)).toEqual([204, ...Array(9).fill(400)]);
  const winner = passwords[responses.findIndex((response) => response.status === 204)];
  expect((await login(winner)).status).toBe(200);
  expect((await pool.query('SELECT password_version FROM users')).rows).toEqual([
    { password_version: 1 },
  ]);
  expect((await reset(code)).body).toEqual(WRONG_CODE);
});

test('many forgotten passwords at the same moment send one email', async () => {
  const responses = await Promise.all(Array.from({ length: 30 }, () => forgot()));

  expect(new Set(statuses(responses))).toEqual(new Set([202]));
  await vi.waitFor(() => expect(getEmails(ANN.email)).toHaveLength(1));
  expect(fetch).toHaveBeenCalledOnce();
});

test('100 wrong codes at once use up the attempts, so the right one is refused', async () => {
  const code = await requestCode();

  const responses = await Promise.all(
    Array.from({ length: 100 }, (_, i) => reset(change(code, i + 1)))
  );

  expect(new Set(statuses(responses))).toEqual(new Set([400]));
  expect((await reset(code)).body).toEqual(WRONG_CODE);
  expect((await login(ANN.password)).status).toBe(200);
});

test('after 5 wrong codes the right one is refused', async () => {
  const code = await requestCode();
  for (let i = 0; i < 5; i += 1) expect((await reset(change(code))).body).toEqual(WRONG_CODE);

  expect((await reset(code)).body).toEqual(WRONG_CODE);
  expect((await login(ANN.password)).status).toBe(200);
});

test('a code for a new account does not reset a password, and the other way round', async () => {
  await post('register', { name: 'Ben', email: 'ben@example.com', password: 'long-enough' });
  const registerCode = getCode('ben@example.com');
  await forgot('ben@example.com');

  expect((await reset(registerCode, { email: 'ben@example.com' })).body).toEqual(WRONG_CODE);

  const resetCode = await requestCode();
  const stranger = { ...ANN, name: 'Stranger', password: 'strangers-password' };
  await post('register', stranger);
  expect((await post('verify-email', { ...stranger, code: resetCode })).body).toEqual(WRONG_CODE);
});

test('the code of one person does not work for another', async () => {
  await logInAs('ben');
  await forgot('ben@example.com');
  const code = await requestCode();
  await vi.waitFor(() => expect(getCode('ben@example.com')).toBeDefined());

  const response = await reset(code, { email: 'ben@example.com' });

  if (code !== getCode('ben@example.com')) expect(response.body).toEqual(WRONG_CODE);
  expect((await reset(code)).status).toBe(204);
});

test.each([
  ['', 'Please enter your password.'],
  ['1234567', 'Password must be at least 8 characters.'],
  ['a'.repeat(73), 'Password must be 72 characters or fewer. Emoji and accents count as more than one.'],
])('the new password %j is refused, and no attempt is used', async (password, message) => {
  const code = await requestCode();

  const response = await reset(code, { password });

  expect(response.status).toBe(400);
  expect(response.body).toEqual({ error: { field: 'password', message } });
  expect((await pool.query('SELECT attempts FROM email_codes')).rows).toEqual([{ attempts: 0 }]);
  expect((await reset(code)).status).toBe(204);
});

test.each([
  ['', 'Please enter your email.'],
  ['ann', 'Please enter a valid email.'],
  [`${'a'.repeat(244)}@example.com`, 'Email must be 255 characters or fewer.'],
])('a forgotten password needs a real email, not %j', async (email, message) => {
  const response = await forgot(email);

  expect(response.status).toBe(400);
  expect(response.body).toEqual({ error: { field: 'email', message } });
});

test('no answer tells if an address has an account, but only an account gets an email', async () => {
  const steps = [forgot, forgot, ...Array(6).fill((email) => reset('000000', { email }))];

  for (const send of steps) {
    const answers = [await send(ANN.email), await send(NOBODY)].map(({ status, body, headers }) => ({
      status,
      // The seconds go on counting between the two requests.
      body: body.resendInSeconds ? Math.ceil(body.resendInSeconds / 10) : body,
      headers: Object.keys(headers),
    }));
    expect(answers[0]).toEqual(answers[1]);
  }
  await vi.waitFor(() => expect(getEmails(ANN.email)).toHaveLength(1));
  expect(getEmails(NOBODY)).toEqual([]);
});

test('a right code for an address without an account changes and sends nothing', async () => {
  const { createCode } = await import('../src/services/emailCodes.js');
  const { code } = await createCode(NOBODY, 'reset_password');

  expect((await reset(code, { email: NOBODY })).status).toBe(204);
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  ['is slow', () => new Promise(() => {})],
  ['is down', () => Promise.reject(new TypeError('fetch failed'))],
  ['refuses the key', () => Response.json({ code: 'unauthorized' }, { status: 401 })],
])('when Brevo %s, the answer is the same for every address', async (name, answer) => {
  fetch.mockImplementation(async () => answer());

  const [known, unknown] = [await forgot(), await forgot(NOBODY)];

  expect([known.status, unknown.status]).toEqual([202, 202]);
  expect(known.body).toEqual({ resendInSeconds: 60 });
  expect(unknown.body).toEqual({ resendInSeconds: 60 });
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  if (name !== 'is slow') {
    await vi.waitFor(() => expect(log).toHaveBeenCalledOnce());
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/ann@|test-key|\d{6}/);
  }
});

test('the new password stays, also when the email about it fails', async () => {
  const code = await requestCode();
  fetch.mockRejectedValueOnce(new TypeError('fetch failed'));

  expect((await reset(code)).status).toBe(204);
  expect((await login(NEW_PASSWORD)).status).toBe(200);
});

test('with EMAIL_VERIFICATION off, a password cannot be reset', async () => {
  config.isEmailOn = false;

  const response = await forgot();

  expect(response.status).toBe(503);
  expect(response.body).toEqual({
    error: { field: null, message: 'This server does not send emails, so it cannot reset a password.' },
  });
  expect((await reset('000000')).body).toEqual(WRONG_CODE);
  expect(fetch).not.toHaveBeenCalled();
});

// Whoever takes over the owner's mailbox must not get the account.
test('the owner gets no reset email and keeps the password, with the same answers', async () => {
  await pool.query("UPDATE users SET role = 'OWNER_ADMIN'");

  const asked = await forgot();
  const unknown = await forgot(NOBODY);

  expect([asked.status, asked.body]).toEqual([unknown.status, unknown.body]);
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(sentEmails).toEqual([]);

  // Also with a code from before the account became the owner's.
  await pool.query('DELETE FROM email_codes');
  await pool.query("UPDATE users SET role = 'USER'");
  const oldCode = await requestCode();
  await pool.query("UPDATE users SET role = 'OWNER_ADMIN'");
  sentEmails.length = 0;
  const response = await reset(oldCode);

  expect(response.status).toBe(204);
  expect(sentEmails).toEqual([]);
  expect((await login(ANN.password)).status).toBe(200);
  expect((await login(NEW_PASSWORD)).status).toBe(401);
});

test('a password reset confirms the address, and keeps an earlier confirmation', async () => {
  const confirmed = async () =>
    (await pool.query('SELECT email_confirmed_at AS at FROM users WHERE email = $1', [ANN.email]))
      .rows[0].at;
  await pool.query('UPDATE users SET email_confirmed_at = NULL');

  await reset(await requestCode());
  const first = await confirmed();
  expect(first).toBeInstanceOf(Date);

  await pool.query('DELETE FROM email_codes');
  await reset(await requestCode());
  expect(await confirmed()).toEqual(first);
});
