import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';

const USER = { name: 'Test User', email: 'test@example.com', password: 'long-enough' };
const TOO_MANY = {
  error: { field: null, message: 'Too many attempts. Please try again in a few minutes.' },
};

let app;
let pool;

// The other tests run with high limits. Here every test starts its own app, with a new count.
async function startApp(settings) {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  vi.resetModules();
  ({ app } = await import('../src/app.js'));
  ({ pool } = await import('../src/db.js'));
}

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await pool.end();
});

function register(email = USER.email) {
  return request(app).post('/api/auth/register').send({ ...USER, email });
}

function login(password = USER.password, headers = {}) {
  return request(app).post('/api/auth/login').set(headers).send({ ...USER, password });
}

const getStatuses = (responses) => responses.map((response) => response.status);

test('after too many wrong passwords, the right one is refused too, for 15 minutes', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T10:00:00Z') });
  await startApp({ LOGIN_LIMIT: '3' });
  await register();
  for (let i = 0; i < 3; i += 1) expect((await login('wrong')).status).toBe(401);

  const response = await login();

  expect(response.status).toBe(429);
  expect(response.body).toEqual(TOO_MANY);
  expect(response.headers['retry-after']).toBe('900');
  vi.setSystemTime(new Date('2026-10-15T10:15:01Z'));
  expect((await login()).status).toBe(200);
});

test('logins that work do not count', async () => {
  await startApp({ LOGIN_LIMIT: '2' });
  await register();

  for (let i = 0; i < 5; i += 1) expect((await login()).status).toBe(200);
  expect((await login('wrong')).status).toBe(401);
});

test('a server error does not count as a failed login', async () => {
  await startApp({ LOGIN_LIMIT: '2' });
  await register();
  expect((await login('wrong')).status).toBe(401);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const broken = vi.spyOn(pool, 'query').mockRejectedValue(new Error('the database is down'));

  for (let i = 0; i < 3; i += 1) expect((await login()).status).toBe(500);

  broken.mockRestore();
  expect((await login('wrong')).status).toBe(401);
  expect((await login()).status).toBe(429);
});

test('guesses at the same moment are counted too', async () => {
  await startApp({ LOGIN_LIMIT: '3' });

  const responses = await Promise.all(Array.from({ length: 8 }, () => login('wrong')));

  expect(getStatuses(responses).sort()).toEqual([401, 401, 401, 429, 429, 429, 429, 429]);
});

test('every try to register counts', async () => {
  await startApp({ REGISTER_LIMIT: '2' });

  const responses = [await register('a@example.com'), await register('a@example.com')];
  const last = await register('b@example.com');

  expect(getStatuses(responses)).toEqual([201, 409]);
  expect(last.status).toBe(429);
  expect(last.body).toEqual(TOO_MANY);
});

test('a visitor cannot escape the limit with a made-up address', async () => {
  await startApp({ LOGIN_LIMIT: '1' });

  await login('wrong', { 'X-Forwarded-For': '192.0.2.1' });

  expect((await login('wrong', { 'X-Forwarded-For': '192.0.2.2' })).status).toBe(429);
});

test('behind a proxy, every visitor has their own count', async () => {
  await startApp({ LOGIN_LIMIT: '1', TRUST_PROXY: '1' });

  // The proxy adds the real address at the end. Anything before it was sent by the visitor.
  const first = { 'X-Forwarded-For': '192.0.2.1' };
  expect((await login('wrong', first)).status).toBe(401);
  expect((await login('wrong', { 'X-Forwarded-For': '192.0.2.2' })).status).toBe(401);
  expect((await login('wrong', { 'X-Forwarded-For': '192.0.2.3, 192.0.2.1' })).status).toBe(429);
});
