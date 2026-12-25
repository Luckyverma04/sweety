import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { codeNow, cookiesOf, makeOwner, OWNER } from './ownerHelpers.js';

// The client hosted apart from the API: FRONTEND_URL, CORS and the cookies that work across sites.
const PAGE = 'https://app.example.com';
const SECOND = 'https://second.example.org';
const USER = { name: 'Test User', email: 'test@example.com', password: 'long-enough' };
const CROSS = { Origin: PAGE, 'Sec-Fetch-Site': 'cross-site' };
const OTHER_SITE = { error: { field: null, message: 'This request came from another website.' } };

let app;
let pool;

// The config is read when the app loads, so every test starts an app with its own settings.
async function startApp(settings = {}) {
  for (const [name, value] of Object.entries({ FRONTEND_URL: PAGE, ...settings })) {
    vi.stubEnv(name, value);
  }
  vi.resetModules();
  ({ app } = await import('../src/app.js'));
  ({ pool } = await import('../src/db.js'));
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  pool = undefined;
});

const send = (method, path, headers = CROSS) => request(app)[method](path).set(headers);

async function logIn(headers = CROSS) {
  await send('post', '/api/auth/register', headers).send(USER);
  return send('post', '/api/auth/login', headers).send(USER);
}

// What a preflight asks before a browser sends the request itself.
const preflight = (path, origin) =>
  send('options', path, {
    Origin: origin,
    'Access-Control-Request-Method': 'PUT',
    'Access-Control-Request-Headers': 'content-type,x-account-id',
  });

const corsHeaders = (response) =>
  Object.keys(response.headers).filter((name) => name.startsWith('access-control-'));

const LOOKALIKES = [
  'https://example.com',
  'https://app.example.com.evil.com',
  'https://evil-app.example.com',
  'https://sub.app.example.com',
  'http://app.example.com',
  'https://app.example.com:8443',
  'HTTPS://APP.EXAMPLE.COM',
  'https://app.example.com/',
  'null',
];

describe('CORS', () => {
  beforeEach(() => startApp());

  test('the page of FRONTEND_URL may read the answer, with its cookie', async () => {
    const response = await send('get', '/api/health');

    expect(response.headers['access-control-allow-origin']).toBe(PAGE);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers.vary).toContain('Origin');
  });

  test.each(LOOKALIKES)('%s gets no CORS header, and its change is refused', async (origin) => {
    const read = await send('get', '/api/health', { Origin: origin });
    const asked = await preflight('/api/auth/login', origin);
    const change = await send('post', '/api/auth/logout', {
      Origin: origin,
      'Sec-Fetch-Site': 'cross-site',
    });

    expect([...corsHeaders(read), ...corsHeaders(asked), ...corsHeaders(change)]).toEqual([]);
    expect(read.headers.vary).toContain('Origin');
    expect(change.status).toBe(403);
    expect(change.body).toEqual(OTHER_SITE);
    expect(change.headers['set-cookie']).toBeUndefined();
  });

  test('a preflight is answered with only what the client uses', async () => {
    const response = await preflight('/api/readings/1', PAGE);

    expect(response.status).toBe(204);
    expect(response.headers).toMatchObject({
      'access-control-allow-origin': PAGE,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST, PUT, DELETE',
      'access-control-allow-headers': 'Content-Type, X-Account-Id',
      'access-control-max-age': '7200',
    });
    expect(response.headers.vary).toContain('Origin');
  });

  test('a preflight of the console is answered before anyone is asked who they are', async () => {
    expect((await preflight('/api/admin/users', PAGE)).status).toBe(204);
  });

  test.each([
    ['401', () => send('get', '/api/auth/me'), 401],
    [
      '409',
      async () => {
        const login = await logIn();
        return send('get', '/api/auth/me').set({ Cookie: cookiesOf(login), 'X-Account-Id': '999' });
      },
      409,
    ],
    ['400 for a body that is not JSON', () => send('post', '/api/auth/login').type('json').send('{'), 400],
    ['404', () => send('get', '/api/nothing'), 404],
  ])('the client can read a %s', async (name, ask, status) => {
    const response = await ask();

    expect(response.status).toBe(status);
    expect(response.headers['access-control-allow-origin']).toBe(PAGE);
  });
});

test('the client can read a 429', async () => {
  await startApp({ LOGIN_LIMIT: '1' });
  await send('post', '/api/auth/login').send({ ...USER, email: 'nobody@example.com' });

  const response = await send('post', '/api/auth/login').send(USER);

  expect(response.status).toBe(429);
  expect(response.headers['access-control-allow-origin']).toBe(PAGE);
});

test('the client can read a 500', async () => {
  await startApp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(pool, 'query').mockRejectedValue(new Error('the database is down'));

  const response = await send('post', '/api/auth/register').send(USER);

  vi.restoreAllMocks();
  expect(response.status).toBe(500);
  expect(response.headers['access-control-allow-origin']).toBe(PAGE);
});

test('several addresses can be listed, and each gets its own name back', async () => {
  await startApp({ FRONTEND_URL: `${PAGE}/, ${SECOND}` });

  for (const origin of [PAGE, SECOND]) {
    const response = await send('get', '/api/health', { Origin: origin });
    expect(response.headers['access-control-allow-origin']).toBe(origin);
  }
});

test('without FRONTEND_URL there is no CORS, and another site stays refused', async () => {
  await startApp({ FRONTEND_URL: '' });

  const read = await send('get', '/api/health');
  const change = await send('post', '/api/auth/logout');

  expect(corsHeaders(read)).toEqual([]);
  expect(read.headers.vary).toBeUndefined();
  expect(corsHeaders(await preflight('/api/auth/login', PAGE))).toEqual([]);
  expect(change.status).toBe(403);
});

describe('a request that changes something', () => {
  beforeEach(() => startApp());

  test.each([
    ['from the page', CROSS, 204],
    ['from the page, by an old browser', { Origin: PAGE }, 204],
    ['from another site without Origin', { 'Sec-Fetch-Site': 'cross-site' }, 403],
    ['from a subdomain of the API without Origin', { 'Sec-Fetch-Site': 'same-site' }, 403],
  ])('%s', async (name, headers, status) => {
    expect((await send('post', '/api/auth/logout', headers)).status).toBe(status);
  });
});

const CROSS_SITE_COOKIE = ['HttpOnly', 'Secure', 'SameSite=None', 'Partitioned'];
const SAME_SITE_COOKIE = ['HttpOnly', 'SameSite=Lax'];
const CROSS_ONLY = ['Secure', 'Partitioned', 'SameSite=None'];

describe('the login cookie', () => {
  test.each([
    ['without FRONTEND_URL', { FRONTEND_URL: '' }, SAME_SITE_COOKIE, CROSS_ONLY],
    ['on localhost over http', { FRONTEND_URL: 'http://localhost:5173' }, SAME_SITE_COOKIE, CROSS_ONLY],
    ['for a page on another site', {}, CROSS_SITE_COOKIE, ['SameSite=Lax']],
  ])('%s', async (name, settings, present, absent) => {
    await startApp(settings);
    const headers = settings.FRONTEND_URL === undefined ? CROSS : {};

    const login = await logIn(headers);
    const logout = await send('post', '/api/auth/logout', headers).set('Cookie', cookiesOf(login));

    // Removed only by an answer with the same attributes.
    for (const response of [login, logout]) {
      const [cookie] = response.headers['set-cookie'];
      const parts = cookie.split('; ');
      expect(parts).toEqual(expect.arrayContaining([...present, 'Path=/']));
      for (const part of absent) expect(parts).not.toContain(part);
    }
    expect(logout.headers['set-cookie'][0]).toContain('token=;');
  });

  test('is removed with the same attributes when the account is deleted', async () => {
    await startApp();
    const login = await logIn();

    const response = await send('delete', '/api/auth/account')
      .set('Cookie', cookiesOf(login))
      .send({ password: USER.password });

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie'][0].split('; ')).toEqual(
      expect.arrayContaining(CROSS_SITE_COOKIE)
    );
  });

  test('a logged out token stays refused', async () => {
    await startApp();
    const cookie = cookiesOf(await logIn());
    await send('post', '/api/auth/logout').set('Cookie', cookie);

    expect((await send('get', '/api/auth/me').set('Cookie', cookie)).status).toBe(401);
  });

  test('of the console has the same protection, and keeps its path', async () => {
    await startApp();
    const owner = await makeOwner();
    const login = await send('post', '/api/auth/login').send(OWNER);

    const opened = await send('post', '/api/admin/login')
      .set('Cookie', cookiesOf(login))
      .send({ password: OWNER.password, code: codeNow(owner) });
    const closed = await send('post', '/api/admin/logout').set(
      'Cookie',
      `${cookiesOf(login)}; ${cookiesOf(opened)}`
    );

    for (const response of [opened, closed]) {
      expect(response.headers['set-cookie'][0].split('; ')).toEqual(
        expect.arrayContaining([...CROSS_SITE_COOKIE, 'Path=/api/admin'])
      );
    }
  });
});

describe('FRONTEND_URL', () => {
  test.each([
    '*',
    'https://*.example.com',
    'http://app.example.com',
    'app.example.com',
    'https://app.example.com/page',
    'https://app.example.com?x=1',
    'https://user@app.example.com',
    'ftp://app.example.com',
    'null',
    `${PAGE},*`,
  ])('refuses %s', async (value) => {
    await expect(startApp({ FRONTEND_URL: value })).rejects.toThrow('FRONTEND_URL must be');
  });
});
