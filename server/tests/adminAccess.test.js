import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { requireFreshCode, requireOwner, requireOwnerSession } from '../src/middleware/requireOwner.js';
import { adminRouter } from '../src/routes/admin.js';
import { logInAs } from './helpers.js';
import { cookiesOf, makeOwner, OWNER, codeNow } from './ownerHelpers.js';

// The routes are read from the router itself, so a new one is tested without anyone thinking of it.
const ROUTES = adminRouter.stack
  .filter((layer) => layer.route)
  .flatMap((layer) =>
    Object.keys(layer.route.methods).map((method) => [method, layer.route.path])
  );
// How many at least. Raise it with every new route.
const AT_LEAST = 28;
const OPEN_WITHOUT_FRESH_CODE = ['/login', '/logout', '/confirm'];

const LOGIN_AGAIN = { error: { field: 'login', message: 'Please confirm that it is you.' } };
const CODE_AGAIN = { error: { field: 'code', message: 'Please enter a new code.' } };

let owner;
let user;
let ids;

beforeEach(async () => {
  owner = await makeOwner();
  await logInAs('ann');
  const { rows } = await pool.query("SELECT id, password_version FROM users WHERE name = 'ann'");
  user = rows[0];
  const logins = await pool.query('SELECT login_id FROM logins WHERE user_id = $1', [user.id]);
  const feedback = await pool.query(
    `INSERT INTO feedback (user_id, topic, message) VALUES ($1, 'idea', 'More colours')
     RETURNING id`,
    [user.id]
  );
  ids = { users: user.id, sessions: logins.rows[0].login_id, feedback: feedback.rows[0].id };
});

// "/users/:id/disable" with a real id.
function addressOf(path) {
  const [, first] = path.split('/');
  const address = path.replace(':id', ids[first]);
  if (address.includes(':') || address.includes('undefined')) {
    throw new Error(`This test has no value for ${path}.`);
  }
  return `/api/admin${address}`;
}

async function logInCookie({ email, password }) {
  const response = await request(app).post('/api/auth/login').send({ email, password });
  return cookiesOf(response);
}

async function openCookie(diary) {
  await pool.query('UPDATE owner_login SET last_step = 0');
  const response = await request(app)
    .post('/api/admin/login')
    .set('Cookie', diary)
    .send({ password: OWNER.password, code: codeNow(owner) });
  return cookiesOf(response);
}

const send = (method, address, cookies, headers = {}) =>
  request(app)[method](address).set('Cookie', cookies).set(headers);

// Everything a caller can see, but the time.
function seen(response) {
  const { date, ...headers } = response.headers;
  return { status: response.status, body: response.body, text: response.text, headers };
}

const sign = (payload, secret = config.jwtSecret) =>
  `token=${jwt.sign(payload, secret, { jwtid: randomUUID(), expiresIn: 60 })}`;

async function ownerVersion() {
  const { rows } = await pool.query('SELECT password_version FROM users WHERE id = $1', [owner.id]);
  return rows[0].password_version;
}

// Callers who are not the owner. None of them may learn that an admin address exists.
const STRANGERS = {
  'nobody': async () => '',
  'a user': async () => logInCookie({ email: 'ann@example.com', password: 'long-enough' }),
  'a user with the owner cookie': async () => {
    const stolen = await openCookie(await logInCookie(OWNER));
    return `${await logInCookie({ email: 'ann@example.com', password: 'long-enough' })}; ${stolen}`;
  },
  'an old login of the owner': async () => {
    const cookie = await logInCookie(OWNER);
    const both = `${cookie}; ${await openCookie(cookie)}`;
    await pool.query('UPDATE users SET password_version = password_version + 1 WHERE id = $1', [
      owner.id,
    ]);
    return both;
  },
  'a logged out login of the owner': async () => {
    const cookie = await logInCookie(OWNER);
    const both = `${cookie}; ${await openCookie(cookie)}`;
    await request(app).post('/api/auth/logout').set('Cookie', cookie);
    return both;
  },
  'a token signed with another key': async () =>
    sign({ userId: owner.id, passwordVersion: await ownerVersion() }, 'x'.repeat(40)),
  'a user whose token claims a role': async () =>
    sign({ userId: user.id, passwordVersion: user.password_version, role: 'OWNER_ADMIN' }),
};

// The owner's diary login with each way of not having the second step.
const WITHOUT_SECOND_STEP = {
  'no owner cookie': async (diary) => diary,
  'a made up owner cookie': async (diary) => `${diary}; owner=${'a'.repeat(43)}`,
  'an idle owner cookie': async (diary) => {
    const cookie = await openCookie(diary);
    await pool.query("UPDATE owner_sessions SET used_at = now() - interval '16 minutes'");
    return `${diary}; ${cookie}`;
  },
  'an expired owner cookie': async (diary) => {
    const cookie = await openCookie(diary);
    await pool.query("UPDATE owner_sessions SET started_at = now() - interval '5 hours'");
    return `${diary}; ${cookie}`;
  },
  'the owner cookie of another login': async (diary) =>
    `${diary}; ${await openCookie(await logInCookie(OWNER))}`,
};

test('finds every route of the router, and the router has nothing else in it', () => {
  const source = readFileSync(new URL('../src/routes/admin.js', import.meta.url), 'utf8');
  const written = source.match(/adminRouter\s*\.\s*(get|post|put|patch|delete|all|route)\(/g);

  expect(ROUTES.length).toBe(written.length);
  expect(ROUTES.length).toBeGreaterThanOrEqual(AT_LEAST);
  // Only the three checks, no other router, and the owner is checked before anything.
  const checks = adminRouter.stack.filter((layer) => !layer.route).map((layer) => layer.handle);
  expect(checks).toEqual([requireOwner, requireOwnerSession, requireFreshCode]);
  expect(adminRouter.stack[0].handle).toBe(requireOwner);
  // Only the login comes before the second step.
  const second = adminRouter.stack.findIndex((layer) => layer.handle === requireOwnerSession);
  const early = adminRouter.stack.slice(1, second).map((layer) => layer.route.path);
  expect(early).toEqual(['/login']);
});

describe.each(Object.keys(STRANGERS))('for %s', (who) => {
  test('every admin address answers like one that does not exist', async () => {
    const cookies = await STRANGERS[who]();

    for (const [method, path] of ROUTES) {
      for (const used of [method, 'head', 'options']) {
        const answer = await send(used, addressOf(path), cookies);
        const unknown = await send(used, '/api/does-not-exist', cookies);

        expect(seen(answer), `${used} ${path}`).toEqual(seen(unknown));
        expect(answer.status).toBe(404);
      }
    }
  });
});

test('also an address with a broken id looks like no address', async () => {
  const answer = await send('get', '/api/admin/users/%ZZ', '');
  const unknown = await send('get', '/api/does-not-exist', '');

  expect(seen(answer)).toEqual(seen(unknown));
});

test('without an owner, every admin address answers like one that does not exist', async () => {
  const diary = await logInCookie(OWNER);
  const cookies = `${diary}; ${await openCookie(diary)}`;
  await pool.query("UPDATE users SET role = 'USER'");

  for (const [method, path] of ROUTES) {
    const answer = await send(method, addressOf(path), cookies);

    expect(seen(answer), path).toEqual(seen(await send(method, '/api/does-not-exist', cookies)));
  }
});

describe.each(Object.keys(WITHOUT_SECOND_STEP))('for the owner with %s', (what) => {
  test('every address but the login asks to confirm who it is', async () => {
    const cookies = await WITHOUT_SECOND_STEP[what](await logInCookie(OWNER));

    for (const [method, path] of ROUTES.filter((route) => route[1] !== '/login')) {
      const answer = await send(method, addressOf(path), cookies);

      expect([answer.status, answer.body], `${method} ${path}`).toEqual([403, LOGIN_AGAIN]);
    }
  });
});

async function readEverything() {
  const tables = ['users', 'logins', 'cancelled_logins', 'audit_log', 'feedback', 'app_settings'];
  const rows = [];
  for (const table of tables) rows.push((await pool.query(`SELECT * FROM ${table}`)).rows);
  return rows;
}

test('with a code older than 10 minutes, the owner can change nothing', async () => {
  const diary = await logInCookie(OWNER);
  const cookies = `${diary}; ${await openCookie(diary)}`;
  await pool.query("UPDATE owner_sessions SET confirmed_at = now() - interval '11 minutes'");
  const before = await readEverything();
  const changing = ROUTES.filter(
    ([method, path]) => method !== 'get' && !OPEN_WITHOUT_FRESH_CODE.includes(path)
  );

  for (const [method, path] of changing) {
    const answer = await send(method, addressOf(path), cookies);

    expect([answer.status, answer.body], `${method} ${path}`).toEqual([403, CODE_AGAIN]);
  }
  expect(await readEverything()).toEqual(before);
});

test('the owner with everything in order is never turned away', async () => {
  for (const [method, path] of ROUTES) {
    const diary = await logInCookie(OWNER);
    const cookies = `${diary}; ${await openCookie(diary)}`;

    const answer = await send(method, addressOf(path), cookies);

    expect([403, 404, 500], `${method} ${path}`).not.toContain(answer.status);
  }
  // Each route opens the console anew, with the real cost of the owner's password.
}, 30_000);

test('another website can change nothing for the owner', async () => {
  const diary = await logInCookie(OWNER);
  const cookies = `${diary}; ${await openCookie(diary)}`;
  const before = await readEverything();

  for (const [method, path] of ROUTES.filter((route) => route[0] !== 'get')) {
    const answer = await send(method, addressOf(path), cookies, { 'Sec-Fetch-Site': 'cross-site' });

    expect([answer.status, answer.body.error.message], path).toEqual([
      403,
      'This request came from another website.',
    ]);
  }
  expect(await readEverything()).toEqual(before);
});

test("the owner's page of another account is told to reload", async () => {
  const diary = await logInCookie(OWNER);

  const answer = await send('get', '/api/admin/session', diary, { 'X-Account-Id': String(user.id) });

  expect(answer.status).toBe(409);
});
