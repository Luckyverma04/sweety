import { beforeEach, expect, test } from 'vitest';
import { pool } from '../src/db.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

let room;
let ann;

beforeEach(async () => {
  const owner = await makeOwner();
  ann = await logInAs('ann');
  await logInAs('ben');
  room = await openConsole(owner);
});

const get = async () => (await room.get('/api/admin/privacy')).body;

test('says what is held, how long, and who said yes or no', async () => {
  await ann.put('/api/auth/usage').send({ share: true, version: 3 });

  const body = await get();

  expect(body.choices).toEqual({ yes: 1, no: 0, notAsked: 1 });
  expect(body).toMatchObject({ usageDays: 90, accountDays: 365 });
  const audit = body.tables.find((row) => row.table === 'audit_log');
  expect(audit.rows).toBeGreaterThan(0);
  expect(audit.bytes).toBeGreaterThan(0);
  expect(audit.oldest).not.toBeNull();
  expect(body.tables.map((row) => row.table)).not.toContain('readings');
});

test('deletes old data on request, and writes it down', async () => {
  await pool.query(
    `INSERT INTO events (at, kind, name, browser, system, device)
     VALUES (now() - interval '91 days', 'usage', 'old_use', 'other', 'other', 'computer')`
  );

  expect((await room.post('/api/admin/privacy/clean-up')).status).toBe(204);

  const { rows } = await pool.query("SELECT 1 FROM events WHERE name = 'old_use'");
  expect(rows).toEqual([]);
  const audit = await pool.query("SELECT 1 FROM audit_log WHERE action = 'clean_up_run'");
  expect(audit.rows).toHaveLength(1);
  expect((await get()).lastCleanUpAt).not.toBeNull();
});

test('deletes old rows of every table that has a period', async () => {
  const old = "now() - interval '400 days'";
  await pool.query(
    `INSERT INTO email_log (at, purpose, result, took_ms) VALUES (${old}, 'verify', 'sent', 1);
     INSERT INTO request_stats (hour, route, requests, refused, failures, under_100, under_300,
       under_1000) VALUES (${old}, 'GET /api/old', 1, 0, 0, 1, 1, 1);
     INSERT INTO server_errors (route, type, place, first_at, last_at, times)
       VALUES ('GET /api/old', 'Error', 'old.js:1', ${old}, ${old}, 1);
     INSERT INTO logins (login_id, user_id, password_version, expires_at, browser, system, device)
       SELECT gen_random_uuid(), id, 0, ${old}, 'other', 'other', 'computer' FROM users LIMIT 1`
  );

  await room.post('/api/admin/privacy/clean-up');

  const { rows } = await pool.query(
    `SELECT (SELECT count(*) FROM email_log WHERE at < ${old} + interval '1 day')::int AS emails,
       (SELECT count(*) FROM request_stats WHERE route = 'GET /api/old')::int AS numbers,
       (SELECT count(*) FROM server_errors WHERE route = 'GET /api/old')::int AS errors,
       (SELECT count(*) FROM logins WHERE expires_at < now())::int AS logins`
  );
  expect(rows[0]).toEqual({ emails: 0, numbers: 0, errors: 0, logins: 0 });
});
