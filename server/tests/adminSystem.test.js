import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { flush } from '../src/services/record.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

let owner;
let ann;

beforeEach(async () => {
  owner = await makeOwner();
  ann = await logInAs('ann');
  await flush();
  await pool.query('TRUNCATE request_stats');
});

afterEach(() => vi.restoreAllMocks());

async function readStats() {
  await flush();
  const { rows } = await pool.query(
    'SELECT route, requests, refused, failures, under_1000 FROM request_stats ORDER BY route COLLATE "C"'
  );
  return rows;
}

test('counts requests by the route in the code, never by the address that was asked', async () => {
  await ann.get('/api/readings?date=2026-07-25');
  await ann.get('/api/readings?date=nonsense');
  await ann.delete('/api/readings/12345');
  await ann.put('/API/Readings/777').send({});
  await request(app).get('/api/nothing/424242');
  await request(app).get('/api/health');

  const stats = await readStats();

  expect(stats.map((row) => [row.route, row.requests, row.refused])).toEqual([
    ['DELETE /api/readings/:id', 1, 1],
    ['GET /api/readings', 2, 1],
    ['PUT /api/readings/:id', 1, 1],
    ['not matched', 1, 1],
  ]);
  expect(stats[1].under_1000).toBe(2);
});

test('keeps where the server failed, without the message of the error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await pool.query('ALTER TABLE readings RENAME TO readings_away');
  try {
    expect((await ann.get('/api/readings?date=2026-07-25')).status).toBe(500);
    await ann.get('/api/readings?date=2026-07-24');
  } finally {
    await pool.query('ALTER TABLE readings_away RENAME TO readings');
  }
  await flush();

  const { rows } = await pool.query('SELECT route, type, place, times FROM server_errors');

  expect(rows).toEqual([
    {
      route: 'GET /api/readings',
      type: expect.stringMatching(/Error$/),
      place: expect.stringMatching(/^[\w/]+\.js:\d+$/),
      times: 2,
    },
  ]);
  expect(JSON.stringify(rows)).not.toContain('readings_away');
  expect((await readStats())[0].failures).toBe(2);
});

test('gives the health of the server and the slowest routes first', async () => {
  await pool.query(
    `INSERT INTO request_stats VALUES
       (now(), 'GET /api/fast', 10, 0, 0, 10, 10, 10),
       (now(), 'GET /api/slow', 10, 0, 0, 0, 5, 10),
       (now() - interval '8 days', 'GET /api/old', 1, 0, 0, 0, 0, 0)`
  );
  const room = await openConsole(owner);

  const health = (await room.get('/api/admin/health')).body;
  const performance = (await room.get('/api/admin/performance?days=7')).body;

  expect(health).toMatchObject({ isEmailOn: false, notRecorded: 0 });
  expect(health.databaseMb).toBeGreaterThan(0);
  expect(health.memoryMb).toBeGreaterThan(0);
  const routes = performance.routes.map((row) => row.route);
  expect(routes[0]).toBe('GET /api/slow');
  expect(routes).toContain('GET /api/fast');
  expect(routes).not.toContain('GET /api/old');
});

test('without an owner nothing is kept about requests', async () => {
  await pool.query("UPDATE users SET role = 'USER'");

  await request(app).get('/api/privacy');

  expect(await readStats()).toEqual([]);
});
