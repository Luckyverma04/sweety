import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { shortEmail } from '../src/utils/shortEmail.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

const ANN = { email: 'ann@example.com', password: 'long-enough' };
const DISABLED = 'This account is disabled. Please contact the owner of this site.';

let owner;
let ann;
let annId;
let room;

beforeEach(async () => {
  owner = await makeOwner();
  ann = await logInAs('ann');
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  annId = rows[0].id;
  room = await openConsole(owner);
});

const get = (path) => room.get(`/api/admin${path}`);
const post = (path) => room.post(`/api/admin${path}`);
const logIn = (details = ANN) => request(app).post('/api/auth/login').send(details);
const namesOf = async (query = '') =>
  (await get(`/users${query}`)).body.users.map((user) => user.name);

async function readAnn() {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [annId]);
  return rows[0];
}

async function readAudit() {
  const { rows } = await pool.query(
    "SELECT action, user_id FROM audit_log WHERE action NOT LIKE 'console%' ORDER BY id"
  );
  return rows.filter((row) => !row.action.startsWith('owner'));
}

async function addUsers(count) {
  await pool.query(
    `INSERT INTO users (name, email, password_hash)
     SELECT 'Person ' || lpad(n::text, 3, '0'), 'person' || n || '@example.com', 'x'
     FROM generate_series(1, $1) AS n`,
    [count]
  );
}

test.each([
  ['asha@gmail.com', 'as•••@gmail.com'],
  ['abc@x.com', 'ab•••@x.com'],
  ['ab@x.com', 'a•••@x.com'],
  ['a@x.com', 'a•••@x.com'],
])('shortens %s', (email, short) => {
  expect(shortEmail(email)).toBe(short);
});

test('lists the users and not the owner, with a short address', async () => {
  await request(app).post('/api/auth/logout');

  const response = await get('/users');

  expect(response.body).toEqual({
    users: [
      {
        id: annId,
        name: 'ann',
        email: 'an•••@example.com',
        createdAt: expect.any(String),
        lastActiveAt: expect.any(String),
        status: 'active',
        sharesUsage: 'not asked',
      },
    ],
    hasMore: false,
    waitingForCode: 0,
  });
  expect((await get(`/users/${annId}`)).body.user).toEqual(response.body.users[0]);
});

test('searches by a part of a name or by the whole address only', async () => {
  await logInAs('ben');

  expect(await namesOf('?search=AN')).toEqual(['ann']);
  expect(await namesOf('?search=ann@example.com')).toEqual(['ann']);
  expect(await namesOf('?search=example.com')).toEqual([]);
  expect(await namesOf('?search=%25')).toEqual([]);
  expect(await namesOf('?search=_')).toEqual([]);
  expect(await namesOf("?search='%20OR%201=1--")).toEqual([]);
  expect(await namesOf('?search=a&search=b')).toEqual(['ben', 'ann']);
});

test('filters by status and sorts', async () => {
  await logInAs('ben');
  await post(`/users/${annId}/disable`);

  expect(await namesOf('?status=disabled')).toEqual(['ann']);
  expect(await namesOf('?status=active')).toEqual(['ben']);
  expect(await namesOf()).toEqual(['ben', 'ann']);
  expect(await namesOf('?sort=oldest')).toEqual(['ann', 'ben']);
  expect(await namesOf('?sort=name')).toEqual(['ann', 'ben']);
  expect(await namesOf('?sort=last_active')).toEqual(['ben', 'ann']);
  expect(await namesOf('?sort=toString')).toEqual(['ben', 'ann']);
});

test('gives 50 at a time', async () => {
  await addUsers(60);

  const first = (await get('/users')).body;
  const second = (await get('/users?skip=50')).body;

  expect([first.users.length, first.hasMore]).toEqual([50, true]);
  expect([second.users.length, second.hasMore]).toEqual([11, false]);
});

test('counts who still waits for a code', async () => {
  await pool.query(`INSERT INTO registrations (email, name, password_hash, created_at) VALUES
    ('new@example.com', 'N', 'x', now()), ('old@example.com', 'O', 'x', now() - interval '2 days')`);

  expect((await get('/users')).body.waitingForCode).toBe(1);
});

test('the full address is shown only on request, with a line in the audit log', async () => {
  const response = await post(`/users/${annId}/show-email`);

  expect(response.body).toEqual({ email: ANN.email });
  expect(await readAudit()).toEqual([{ action: 'email_shown', user_id: annId }]);
});

test('disabling ends every login at once, keeps the diary, and says so at the next login', async () => {
  await ann.post('/api/readings').send({ date: '2026-10-15', slot: 'after_lunch', value: 120 });

  expect((await post(`/users/${annId}/disable`)).status).toBe(204);

  expect((await ann.get('/api/auth/me')).status).toBe(401);
  const right = await logIn();
  expect([right.status, right.body.error]).toEqual([403, { field: null, message: DISABLED }]);
  expect(right.headers['set-cookie']).toBeUndefined();
  const wrong = await logIn({ ...ANN, password: 'wrong-password' });
  expect([wrong.status, wrong.body.error.message]).toEqual([401, 'Invalid email or password.']);
  expect((await pool.query('SELECT 1 FROM readings')).rows).toHaveLength(1);

  expect((await post(`/users/${annId}/enable`)).status).toBe(204);

  expect((await logIn()).status).toBe(200);
  // The old login stays ended.
  expect((await ann.get('/api/auth/me')).status).toBe(401);
  expect(await readAudit()).toEqual([
    { action: 'user_disabled', user_id: annId },
    { action: 'user_enabled', user_id: annId },
  ]);
});

test('a disabled account cannot log in with emails on either', async () => {
  await post(`/users/${annId}/disable`);
  config.isEmailOn = true;

  const response = await logIn();
  config.isEmailOn = false;

  expect(response.status).toBe(403);
});

test('a login that was made at the moment of disabling is refused too', async () => {
  await pool.query('UPDATE users SET disabled_at = now() WHERE id = $1', [annId]);

  expect((await ann.get('/api/auth/me')).status).toBe(401);
});

test('lists who is logged in, and ends one login', async () => {
  const other = request.agent(app);
  await other.post('/api/auth/login').set('User-Agent', 'Mozilla/5.0 Firefox/132.0').send(ANN);

  const { sessions } = (await get('/sessions')).body;

  expect(sessions.map((session) => session.browser)).toEqual(['firefox', 'other']);
  expect(sessions[0]).toEqual({
    id: expect.any(String),
    userId: annId,
    name: 'ann',
    email: 'an•••@example.com',
    startedAt: expect.any(String),
    seenAt: expect.any(String),
    browser: 'firefox',
    system: 'other',
    device: 'computer',
  });

  expect((await post(`/sessions/${sessions[0].id}/end`)).status).toBe(204);

  expect((await other.get('/api/auth/me')).status).toBe(401);
  expect((await ann.get('/api/auth/me')).status).toBe(200);
  expect((await get(`/sessions?user=${annId}`)).body.sessions).toHaveLength(1);
  expect((await post(`/sessions/${sessions[0].id}/end`)).status).toBe(404);
  expect(await readAudit()).toEqual([{ action: 'session_ended', user_id: annId }]);
});

test('ends all logins of a person, also one that is not in the list', async () => {
  await pool.query('DELETE FROM logins');

  expect((await post(`/users/${annId}/end-sessions`)).status).toBe(204);

  expect((await ann.get('/api/auth/me')).status).toBe(401);
  expect((await logIn()).status).toBe(200);
  expect(await readAudit()).toEqual([{ action: 'sessions_ended', user_id: annId }]);
});

test.each([
  [
    'cancelled',
    `INSERT INTO cancelled_logins SELECT l.login_id, l.expires_at FROM logins l
     JOIN users u ON u.id = l.user_id WHERE u.name = 'ann'`,
  ],
  ['expired', "UPDATE logins SET expires_at = now() - interval '1 second'"],
  ['from before a new password', 'UPDATE users SET password_version = 9 WHERE name = $$ann$$'],
])('a login that is %s is not listed', async (what, statement) => {
  await pool.query(statement);

  expect((await get('/sessions')).body.sessions).toEqual([]);
});

test('the owner cannot act on the own account', async () => {
  const before = await pool.query('SELECT * FROM users WHERE id = $1', [owner.id]);
  const own = await pool.query('SELECT login_id FROM logins WHERE user_id = $1', [owner.id]);

  for (const action of ['show-email', 'end-sessions', 'disable', 'enable']) {
    expect((await post(`/users/${owner.id}/${action}`)).status).toBe(404);
  }
  expect((await get(`/users/${owner.id}`)).status).toBe(404);
  expect((await post(`/sessions/${own.rows[0].login_id}/end`)).status).toBe(404);
  expect((await pool.query('SELECT * FROM users WHERE id = $1', [owner.id])).rows).toEqual(
    before.rows
  );
  expect(await readAudit()).toEqual([]);
});

test.each(['0', '-1', '1.5', 'abc', '99999999999', '1%20OR%201=1'])(
  'knows no person "%s"',
  async (id) => {
    const response = await get(`/users/${id}`);

    expect([response.status, response.body.error.message]).toEqual([
      404,
      'This person does not exist.',
    ]);
    expect((await get(`/sessions?user=${id}`)).status).toBe(404);
  }
);

test.each(['1', 'abc', randomUUID()])('knows no session "%s"', async (id) => {
  const response = await post(`/sessions/${id}/end`);

  expect([response.status, response.body.error.message]).toEqual([
    404,
    'This session does not exist.',
  ]);
});

test('an action that cannot be written to the audit log does not happen', async () => {
  const before = await readAnn();
  const [{ id: loginId }] = (await get('/sessions')).body.sessions;
  await pool.query('ALTER TABLE audit_log ADD CONSTRAINT broken CHECK (false) NOT VALID');

  try {
    for (const path of ['end-sessions', 'disable', 'enable', 'show-email']) {
      const response = await post(`/users/${annId}/${path}`);
      expect(response.status).toBe(500);
      expect(JSON.stringify(response.body)).not.toContain('ann@');
    }
    expect((await post(`/sessions/${loginId}/end`)).status).toBe(500);
  } finally {
    await pool.query('ALTER TABLE audit_log DROP CONSTRAINT broken');
  }
  expect(await readAnn()).toEqual(before);
  expect((await pool.query('SELECT 1 FROM cancelled_logins')).rows).toEqual([]);
});

test('gives the audit log newest first, in pages', async () => {
  await post(`/users/${annId}/disable`);
  await pool.query("INSERT INTO audit_log (action) SELECT 'x' FROM generate_series(1, 60)");

  const first = (await get('/audit')).body;
  const second = (await get(`/audit?before=${first.entries.at(-1).id}`)).body;

  expect([first.entries.length, first.hasMore]).toEqual([50, true]);
  expect(second.hasMore).toBe(false);
  expect(second.entries).toContainEqual({
    id: expect.any(Number),
    at: expect.any(String),
    action: 'user_disabled',
    detail: null,
    userId: annId,
    name: 'ann',
  });
});

test('a line of the audit log stays when the account is deleted', async () => {
  await post(`/users/${annId}/disable`);
  await pool.query('DELETE FROM users WHERE id = $1', [annId]);

  const { entries } = (await get('/audit')).body;

  expect(entries[0]).toMatchObject({ action: 'user_disabled', userId: annId, name: null });
});
