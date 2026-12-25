import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { flush } from '../src/services/record.js';
import { fakeBrevo, getCode } from './fakeBrevo.js';
import { makeOwner, openConsole } from './ownerHelpers.js';

const EVE = { name: 'eve', email: 'eve@example.com', password: 'long-enough' };
let brevo;

beforeEach(() => {
  config.isEmailOn = true;
  brevo = fakeBrevo;
  vi.stubGlobal('fetch', vi.fn((...call) => brevo(...call)));
});

afterEach(() => {
  config.isEmailOn = false;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const register = (person) => request(app).post('/api/auth/register').send(person);

async function readLog() {
  await flush();
  const { rows } = await pool.query('SELECT purpose, result, reason FROM email_log ORDER BY id');
  return rows.map((row) => [row.purpose, row.result, row.reason].filter(Boolean).join(' '));
}

test('notes what came of each email, without the address or the code', async () => {
  await makeOwner();
  vi.spyOn(console, 'error').mockImplementation(() => {});

  await register(EVE);
  brevo = async () => Response.json({ code: 'unauthorized' }, { status: 401 });
  await register({ ...EVE, email: 'ben@example.com' });
  brevo = async () => Response.json({ code: 'Key 120 of eve@example.com' }, { status: 400 });
  await register({ ...EVE, email: 'cat@example.com' });
  brevo = async () => {
    throw new TypeError('fetch failed');
  };
  await register({ ...EVE, email: 'dan@example.com' });

  expect(await readLog()).toEqual([
    'verify sent',
    'verify refused unauthorized',
    'verify refused',
    'verify no_answer',
  ]);
  const { rows } = await pool.query('SELECT * FROM email_log');
  expect(JSON.stringify(rows)).not.toMatch(/example\.com/);
});

test('without an owner, nothing about an email is stored', async () => {
  await register(EVE);

  expect(await readLog()).toEqual([]);
});

test('gives the numbers of the emails to the owner', async () => {
  const owner = await makeOwner();
  await register(EVE);
  await request(app)
    .post('/api/auth/verify-email')
    .send({ ...EVE, code: getCode(EVE.email) });
  await flush();
  const room = await openConsole(owner);

  const { body } = await room.get('/api/admin/emails?days=7');

  expect(body).toMatchObject({
    isEmailOn: true,
    limit: 300,
    lastDay: { sent: 1, failed: 0 },
    results: [{ purpose: 'verify', result: 'sent', reason: null, emails: 1 }],
    codesRefused: 0,
    confirmed: 1,
  });
  expect(body.perDay).toHaveLength(7);
  expect(body.perDay.at(-1)).toMatchObject({ sent: 1, failed: 0 });
});

test('counts only refused codes from emails, not those of the Control Center', async () => {
  const room = await openConsole(await makeOwner());
  await pool.query(
    `INSERT INTO events (at, kind, name, detail, browser, system, device)
     SELECT now(), 'account', 'code_refused', detail, 'other', 'other', 'computer'
     FROM (VALUES ('register'), ('reset_password'), ('console')) AS e(detail)`
  );

  const { body } = await room.get('/api/admin/emails');

  expect(body.codesRefused).toBe(2);
});
