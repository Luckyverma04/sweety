import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';

// The tables are emptied and count from 1 again before every test.
const FIRST_ID = '1';
const SECOND_ID = '2';
const LUNCH = { date: '2026-10-15', slot: 'after_lunch', value: 130 };
const OTHER_ACCOUNT = {
  error: { field: null, message: 'Another account is logged in now. Please reload the page.' },
};
const ROUTES = [
  ['get', '/api/auth/me', 200],
  ['get', '/api/readings', 200],
  ['put', '/api/readings/1', 200],
  ['delete', '/api/readings/1', 204],
  ['post', '/api/readings', 201],
  ['get', '/api/reports/daily?date=2026-10-15', 200],
  ['get', '/api/reports/month-to-date?date=2026-10-15', 200],
  ['get', '/api/reports/monthly?date=2026-10-15', 200],
];

let firstUser;

beforeEach(async () => {
  firstUser = await logInAs('first');
  await logInAs('second');
  await firstUser.post('/api/readings').send(LUNCH);
});

async function listAll() {
  const { rows } = await pool.query('SELECT user_id, slot, value FROM readings ORDER BY id');
  return rows;
}

test('a page of the account that is logged in can use every address', async () => {
  for (const [method, path, status] of ROUTES) {
    const response = await firstUser[method](path).set('X-Account-Id', FIRST_ID).send(LUNCH);

    expect(response.status, `${method} ${path}`).toBe(status);
  }
});

// This is a form of the second account, still open in a tab after the first account logged in.
test('a page of another account can read and change nothing', async () => {
  for (const id of [SECOND_ID, '999', '01', '1, 1', 'abc']) {
    for (const [method, path] of ROUTES) {
      const response = await firstUser[method](path)
        .set('X-Account-Id', id)
        .send({ ...LUNCH, slot: 'after_dinner' });

      expect(response.status, `${method} ${path}`).toBe(409);
      expect(response.body).toEqual(OTHER_ACCOUNT);
    }
  }
  expect(await listAll()).toEqual([{ user_id: 1, slot: 'after_lunch', value: 130 }]);
});

test('the header alone is not a login', async () => {
  const response = await request(app).get('/api/readings').set('X-Account-Id', FIRST_ID);

  expect(response.status).toBe(401);
});

test('a save and a log out at the same moment never save for anyone else', async () => {
  const save = firstUser.post('/api/readings').set('X-Account-Id', FIRST_ID);

  const [saved] = await Promise.all([
    save.send({ ...LUNCH, slot: 'after_dinner' }),
    firstUser.post('/api/auth/logout'),
  ]);

  expect([201, 401]).toContain(saved.status);
  expect((await listAll()).every((reading) => reading.user_id === 1)).toBe(true);
});
