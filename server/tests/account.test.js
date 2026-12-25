import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner } from './ownerHelpers.js';

const remove = (agent, body = { password: 'long-enough' }) =>
  agent.delete('/api/auth/account').send(body);
const count = async (table) =>
  (await pool.query(`SELECT count(*)::int AS rows FROM ${table}`)).rows[0].rows;
const addReading = (agent) =>
  agent.post('/api/readings').send({ date: '2026-07-25', slot: 'after_lunch', value: 120 });

test('deletes the account with everything that belongs to it, and nothing of others', async () => {
  await makeOwner();
  const ann = await logInAs('ann');
  const ben = await logInAs('ben');
  await addReading(ann);
  await addReading(ben);
  await pool.query(
    `INSERT INTO email_codes (email, purpose, code_hash, expires_at, next_email_at)
     VALUES ('ann@example.com', 'reset_password', 'x', now(), now()),
            ('ben@example.com', 'reset_password', 'x', now(), now())`
  );

  const response = await remove(ann);

  expect(response.status).toBe(204);
  expect(response.headers['set-cookie'].join()).toContain('token=;');
  expect((await ann.get('/api/auth/me')).status).toBe(401);
  expect((await ben.get('/api/auth/me')).status).toBe(200);
  expect([await count('readings'), await count('email_codes')]).toEqual([1, 1]);
  const { rows } = await pool.query(
    'SELECT u.email FROM logins l JOIN users u ON u.id = l.user_id'
  );
  expect(rows.map((row) => row.email)).toEqual(['ben@example.com']);
});

test.each([[{ password: 'not-the-one' }], [{}], [{ password: 12345678 }]])(
  'a password like %o deletes nothing and keeps the login',
  async (body) => {
    const ann = await logInAs('ann');

    const response = await remove(ann, body);

    expect([response.status, response.body.error.field]).toEqual([400, 'password']);
    expect((await ann.get('/api/auth/me')).status).toBe(200);
  }
);

test('needs a login, and takes the account from the cookie only', async () => {
  const ann = await logInAs('ann');
  await logInAs('ben');

  expect((await remove(request(app))).status).toBe(401);
  await remove(ann, { password: 'long-enough', id: 2, userId: 2, email: 'ben@example.com' });

  const { rows } = await pool.query('SELECT email FROM users');
  expect(rows).toEqual([{ email: 'ben@example.com' }]);
});

test('the owner cannot delete the owner account on the website', async () => {
  await makeOwner();
  const owner = await logInOwner();

  const response = await remove(owner, { password: 'a password of the owner' });

  expect(response.status).toBe(403);
  expect(await count('users')).toBe(1);
});

// Last in this file: the limit stays for this address.
test('wrong passwords are limited like logins', async () => {
  const ann = await logInAs('ann');
  let status;
  for (let tries = 0; tries <= config.loginLimit; tries += 1) {
    ({ status } = await remove(ann, { password: 'not-the-one' }));
  }

  expect(status).toBe(429);
  expect(await count('users')).toBe(1);
  // Every try compares a password, which is slow on purpose.
}, 20_000);
