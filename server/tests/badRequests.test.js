import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';

const UNREADABLE = {
  error: { field: null, message: 'The request could not be read. Please send valid JSON.' },
};
const LUNCH = { date: '2026-10-15', slot: 'after_lunch', value: 130 };
const SQL = "x'; DROP TABLE readings; --";

const ROUTES_WITH_A_BODY = [
  ['post', '/api/auth/register'],
  ['post', '/api/auth/login'],
  ['post', '/api/auth/verify-email'],
  ['post', '/api/auth/forgot-password'],
  ['post', '/api/auth/reset-password'],
  ['post', '/api/readings'],
  ['put', '/api/readings/1'],
];

async function logInWithReading() {
  const user = await logInAs('test');
  await user.post('/api/readings').send(LUNCH);
  return user;
}

const TOO_LARGE = {
  error: { field: null, message: 'This request is too large. Please send less and try again.' },
};

test.each([
  ['broken JSON', { 'Content-Type': 'application/json' }, '{"value":', 400],
  ['a body over 100 KB', { 'Content-Type': 'application/json' }, `"${'a'.repeat(101 * 1024)}"`, 413],
  ['an unknown encoding', { 'Content-Type': 'application/json', 'Content-Encoding': 'zip' }, '{}', 415],
])('every address refuses %s in the same words', async (name, headers, body, status) => {
  const user = await logInWithReading();

  for (const [method, path] of ROUTES_WITH_A_BODY) {
    const response = await user[method](path).set(headers).send(body);

    expect(response.status, path).toBe(status);
    expect(response.body).toEqual(status === 413 ? TOO_LARGE : UNREADABLE);
  }
});

test.each([
  ['a list', 'application/json', '[{"value":100}]'],
  ['lists and objects inside', 'application/json', '{"name":[],"email":{},"password":[1],"date":{},"slot":[],"value":{}}'],
  ['plain text', 'text/plain', 'value=100'],
  ['a web form', 'application/x-www-form-urlencoded', 'email=a@example.com&password=long-enough&value=100'],
])('a body with %s is a missing field, not a server error', async (name, type, body) => {
  const user = await logInWithReading();

  for (const [method, path] of ROUTES_WITH_A_BODY) {
    const response = await user[method](path).set('Content-Type', type).send(body);

    expect(response.status, path).toBe(400);
    expect(['name', 'email', 'value']).toContain(response.body.error.field);
  }
});

test('SQL in any field is only text', async () => {
  const user = await logInWithReading();
  const query = encodeURIComponent(SQL);

  const responses = [
    await user.post('/api/auth/login').send({ email: SQL, password: SQL }),
    await user.post('/api/auth/login').send({ email: "' OR '1'='1", password: "' OR '1'='1" }),
    await user.post('/api/readings').send({ ...LUNCH, value: SQL }),
    await user.post('/api/readings').send({ ...LUNCH, slot: SQL }),
    await user.post('/api/readings').send({ ...LUNCH, date: SQL }),
    await user.put(`/api/readings/${query}`).send(LUNCH),
    await user.delete(`/api/readings/${query}`),
    await user.delete('/api/readings/1%20OR%201=1'),
    await user.get(`/api/readings?date=${query}`),
    await user.get(`/api/readings?from=${query}&to=${query}`),
    await user.get(`/api/reports/monthly?date=${query}`),
  ];
  const registered = await request(app)
    .post('/api/auth/register')
    .send({ name: SQL, email: 'sql@example.com', password: SQL });

  expect(responses.map(({ status }) => status)).toEqual([
    401, 401, 400, 400, 400, 404, 404, 404, 400, 400, 400,
  ]);
  expect(registered.status).toBe(201);
  expect(registered.body.user.name).toBe(SQL);
  const { rows } = await pool.query('SELECT slot, value FROM readings');
  expect(rows).toEqual([{ slot: 'after_lunch', value: 130 }]);
});
