import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { adminRouter } from '../src/routes/admin.js';
import { fakeBrevo, getCode, sentEmails } from './fakeBrevo.js';
import { logInAs } from './helpers.js';
import { codeNow, makeOwner, openConsole, OWNER } from './ownerHelpers.js';

// No request makes anyone the owner, or changes a role in any way.
const CLAIMS = { role: 'OWNER_ADMIN', isOwner: true, user_id: 1, disabled_at: null };
const BOB = { name: 'Bob', email: 'bob@example.com', password: 'long-enough', ...CLAIMS };

afterEach(() => {
  config.isEmailOn = false;
  vi.unstubAllGlobals();
});

async function readRoles() {
  const { rows } = await pool.query('SELECT email, role FROM users ORDER BY id');
  return rows.map((row) => `${row.email} ${row.role}`);
}

const post = (path, body) => request(app).post(`/api/auth/${path}`).send(body);

test('registering and logging in with a role in the body gives an ordinary user', async () => {
  expect((await post('register', BOB)).status).toBe(201);
  const login = await post('login', BOB);

  expect(login.body.user).toEqual({ id: 1, name: 'Bob', email: BOB.email });
  expect(await readRoles()).toEqual(['bob@example.com USER']);
});

test('so do the code from the email and a new password', async () => {
  config.isEmailOn = true;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  await post('register', BOB);
  const verified = await post('verify-email', { ...BOB, code: getCode(BOB.email) });
  await pool.query('DELETE FROM email_codes');
  sentEmails.length = 0;
  await post('forgot-password', BOB);
  await vi.waitFor(() => expect(getCode(BOB.email)).toBeDefined());
  const reset = await post('reset-password', { ...BOB, code: getCode(BOB.email) });

  expect([verified.status, reset.status]).toEqual([201, 204]);
  expect(await readRoles()).toEqual(['bob@example.com USER']);
});

test('neither does any other request with a body, of a user or of the owner', async () => {
  const owner = await makeOwner();
  const ann = await logInAs('ann');
  const room = await openConsole(owner);
  const reading = { date: '2026-10-15', slot: 'after_lunch', value: 120, ...CLAIMS };
  await ann.post('/api/readings').send(reading);
  await ann.put('/api/readings/1').send(reading);
  await ann.post('/api/auth/logout').send(CLAIMS);
  const hash = await bcrypt.hash('x', 4);
  await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ('C', 'c@example.com', $1)",
    [hash]
  );

  for (const layer of adminRouter.stack.filter((entry) => entry.route?.methods.post)) {
    const address = `/api/admin${layer.route.path.replace(':id', '2')}`;
    const agent = layer.route.path === '/logout' ? await openConsole(owner) : room;
    await agent
      .post(address)
      .send({ ...CLAIMS, password: OWNER.password, code: codeNow(owner, 1) });
  }

  expect(await readRoles()).toEqual([
    'owner@example.com OWNER_ADMIN',
    'ann@example.com USER',
    'c@example.com USER',
  ]);
});
