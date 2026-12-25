import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

const TEST_USER = { name: 'Test User', email: 'test@example.com', password: 'long-enough' };
const PUBLIC_TEST_USER = { id: 1, name: 'Test User', email: 'test@example.com' };
const NOT_LOGGED_IN = { error: { field: null, message: 'Please log in to continue.' } };

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function register(body = TEST_USER) {
  return request(app).post('/api/auth/register').send(body);
}

function login(body = TEST_USER) {
  return request(app).post('/api/auth/login').send(body);
}

function getMe(token) {
  return request(app).get('/api/auth/me').set('Cookie', `token=${token}`);
}

// An agent keeps its cookies, like a browser.
async function logInAgent() {
  await register();
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send(TEST_USER);
  return agent;
}

test('register returns the user and does not log in', async () => {
  const response = await register();

  expect(response.status).toBe(201);
  expect(response.body).toEqual({ user: PUBLIC_TEST_USER });
  expect(response.headers['set-cookie']).toBeUndefined();
});

test('register saves a bcrypt hash, not the password', async () => {
  await register();

  const { rows } = await pool.query('SELECT password_hash FROM users');
  expect(rows[0].password_hash).toMatch(/^\$2b\$10\$/);
});

test('register refuses an email that is already used, in any letter case', async () => {
  await register();

  const response = await register({ ...TEST_USER, email: 'TEST@example.com' });

  expect(response.status).toBe(409);
  expect(response.body).toEqual({
    error: { field: 'email', message: 'This email is already registered.' },
  });
});

test('two registrations at the same moment create one user', async () => {
  const responses = await Promise.all([register(), register()]);

  expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
});

test('register removes a \\0, which PostgreSQL refuses', async () => {
  const response = await register({ ...TEST_USER, name: 'Te\0st User' });

  expect(response.status).toBe(201);
  expect(response.body.user.name).toBe('Test User');
});

test.each([
  ['name', 'a'.repeat(101)],
  ['email', `${'a'.repeat(244)}@example.com`],
])('register gives 400 for a %s that is too long', async (field, value) => {
  const response = await register({ ...TEST_USER, [field]: value });

  expect(response.status).toBe(400);
  expect(response.body.error.field).toBe(field);
});

test.each([
  ['register', 'name', 'Please enter your name.'],
  ['login', 'email', 'Please enter your email.'],
])('%s without a body gives 400', async (path, field, message) => {
  const response = await request(app).post(`/api/auth/${path}`);

  expect(response.status).toBe(400);
  expect(response.body).toEqual({ error: { field, message } });
});

test('login returns the user and sets a safe cookie for 7 days', async () => {
  await register();

  const response = await login({ email: ' TEST@example.com ', password: TEST_USER.password });

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ user: PUBLIC_TEST_USER });
  const cookie = response.headers['set-cookie'][0];
  expect(cookie).toContain('Max-Age=604800; Path=/;');
  expect(cookie).toContain('HttpOnly; SameSite=Lax');

  const { iat, exp } = jwt.decode(cookie.match(/token=([^;]+)/)[1]);
  expect(exp - iat).toBe(604800);
});

test('a wrong password and an unknown email give the same answer', async () => {
  await register();

  const wrongPassword = await login({ ...TEST_USER, password: 'not-the-password' });
  const unknownEmail = await login({ ...TEST_USER, email: 'nobody@example.com' });

  expect(wrongPassword.status).toBe(401);
  expect(wrongPassword.body).toEqual({
    error: { field: null, message: 'Invalid email or password.' },
  });
  expect(unknownEmail.status).toBe(401);
  expect(unknownEmail.body).toEqual(wrongPassword.body);
});

test('an unknown email costs the same password work as a wrong password', async () => {
  await register();
  const compare = vi.spyOn(bcrypt, 'compare');

  await login({ ...TEST_USER, password: 'not-the-password' });
  await login({ ...TEST_USER, email: 'nobody@example.com' });

  expect(compare).toHaveBeenCalledTimes(2);
});

// bcrypt reads only 72 bytes, so without a check the longer password would match too.
test.each([
  ['72 letters', 'a'.repeat(72), 'a'.repeat(73)],
  ['18 emoji, which are 72 bytes', '😀'.repeat(18), `${'😀'.repeat(18)}a`],
])('login refuses a password that only starts with the right one: %s', async (name, password, longer) => {
  await register({ ...TEST_USER, password });

  const response = await login({ ...TEST_USER, password: longer });

  expect(response.status).toBe(401);
  expect(response.body).toEqual({
    error: { field: null, message: 'Invalid email or password.' },
  });
  expect((await login({ ...TEST_USER, password })).status).toBe(200);
});

test('/me returns the user, and today and the hour in APP_TIMEZONE', async () => {
  // Midnight in India, still 14 October in UTC.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T18:30:00Z') });
  const agent = await logInAgent();

  const response = await agent.get('/api/auth/me');

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ user: PUBLIC_TEST_USER, today: '2026-10-15', hour: 0 });
});

// The same query checks the login and reads the person, so it must not send more of the row.
test('/me holds only the id, the name and the email of the user', async () => {
  const agent = await logInAgent();

  const { body } = await agent.get('/api/auth/me');

  expect(Object.keys(body.user).sort()).toEqual(['email', 'id', 'name']);
});

test('/me without a cookie gives 401', async () => {
  const response = await request(app).get('/api/auth/me');

  expect(response.status).toBe(401);
  expect(response.body).toEqual(NOT_LOGGED_IN);
});

test('/me accepts only a token signed by this server that has not expired', async () => {
  await register();
  const payload = { userId: 1 };
  const goodToken = jwt.sign(payload, config.jwtSecret);
  const badTokens = {
    broken: 'abc',
    expired: jwt.sign(payload, config.jwtSecret, { expiresIn: -1 }),
    'wrong secret': jwt.sign(payload, 'another secret'),
    'wrong algorithm': jwt.sign(payload, config.jwtSecret, { algorithm: 'HS512' }),
    unsigned: jwt.sign(payload, '', { algorithm: 'none' }),
  };

  expect((await getMe(goodToken)).status).toBe(200);
  for (const [problem, token] of Object.entries(badTokens)) {
    const response = await getMe(token);
    expect(response.status, problem).toBe(401);
    expect(response.body).toEqual(NOT_LOGGED_IN);
  }
});

test('/me gives 401 when the user was deleted', async () => {
  const agent = await logInAgent();
  await pool.query('DELETE FROM users');

  const response = await agent.get('/api/auth/me');

  expect(response.status).toBe(401);
  expect(response.body).toEqual(NOT_LOGGED_IN);
});

test('logout clears the cookie', async () => {
  const agent = await logInAgent();

  const response = await agent.post('/api/auth/logout');

  expect(response.status).toBe(204);
  expect(response.headers['set-cookie'][0]).toBe(
    'token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax'
  );
  expect((await agent.get('/api/auth/me')).status).toBe(401);
});

test('no response contains the password hash', async () => {
  const registered = await register();
  const agent = await logInAgent();
  const loggedIn = await login();
  const me = await agent.get('/api/auth/me');

  for (const { text } of [registered, loggedIn, me]) {
    expect(text).not.toMatch(/password_hash|\$2b\$/);
  }
});
