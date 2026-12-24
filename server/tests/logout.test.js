import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';

const USER = { email: 'test@example.com', password: 'long-enough' };
const LUNCH = { date: '2026-10-15', slot: 'after_lunch', value: 130 };

async function logInAgain() {
  const response = await request(app).post('/api/auth/login').send(USER);
  return response.headers['set-cookie'][0].split(';')[0];
}

const getMe = (cookie) => request(app).get('/api/auth/me').set('Cookie', cookie);
const logOut = (cookie) => request(app).post('/api/auth/logout').set('Cookie', cookie);

async function countCancelledLogins() {
  const { rows } = await pool.query('SELECT login_id FROM cancelled_logins');
  return rows.length;
}

test('after a log out, a copy of the token works nowhere', async () => {
  await logInAs('test');
  const copy = await logInAgain();
  expect((await getMe(copy)).status).toBe(200);

  await logOut(copy);

  for (const [method, path] of [
    ['get', '/api/auth/me'],
    ['get', '/api/readings'],
    ['post', '/api/readings'],
    ['put', '/api/readings/1'],
    ['delete', '/api/readings/1'],
    ['get', '/api/reports/daily?date=2026-10-15'],
  ]) {
    const response = await request(app)[method](path).set('Cookie', copy).send(LUNCH);
    expect(response.status, `${method} ${path}`).toBe(401);
  }
});

test('a log out ends only its own login, also when both are from the same second', async () => {
  await logInAs('test');
  const [phone, laptop] = [await logInAgain(), await logInAgain()];

  await logOut(phone);

  expect((await getMe(phone)).status).toBe(401);
  expect((await getMe(laptop)).status).toBe(200);
  expect((await getMe(await logInAgain())).status).toBe(200);
});

test('two log outs at the same moment both succeed', async () => {
  await logInAs('test');
  const cookie = await logInAgain();

  const responses = await Promise.all([logOut(cookie), logOut(cookie)]);

  expect(responses.map(({ status }) => status)).toEqual([204, 204]);
  expect(await countCancelledLogins()).toBe(1);
});

test.each([
  ['without a login', () => ''],
  ['with a broken token', () => 'token=abc'],
  ['with a token from before logins had an id', () => `token=${jwt.sign({ userId: 1 }, config.jwtSecret)}`],
])('a log out %s only clears the cookie', async (name, makeCookie) => {
  await logInAs('test');

  const response = await logOut(makeCookie());

  expect(response.status).toBe(204);
  expect(response.headers['set-cookie'][0]).toMatch(/^token=;/);
  expect(await countCancelledLogins()).toBe(0);
});

test('a log out forgets the cancelled logins that have expired by themselves', async () => {
  await pool.query(
    `INSERT INTO cancelled_logins (login_id, expires_at) VALUES
       (gen_random_uuid(), now() - interval '1 minute'), (gen_random_uuid(), now() + interval '1 minute')`
  );
  await logInAs('test');

  await logOut(await logInAgain());

  expect(await countCancelledLogins()).toBe(2);
});
