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
  await ann.put('/api/auth/usage').send({ share: true });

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
