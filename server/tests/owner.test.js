import { spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import request from 'supertest';
import { expect, test } from 'vitest';
import { chooseDatabase } from '../db/chooseDatabase.js';
import { runOwnerDialog } from '../db/ownerDialog.js';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { openPrompt } from '../src/utils/ask.js';
import { hashRecoveryCode } from '../src/utils/recoveryCodes.js';
import { unseal } from '../src/utils/secretBox.js';
import { APP_CODE, fakeKeyboard, readScreen } from './fakeOwnerKeyboard.js';
import { logInAs } from './helpers.js';

const PASSWORD = 'a long owner password';
const NEW_OWNER = ['lucky@example.com', 'Lucky Verma', PASSWORD, PASSWORD, APP_CODE];

async function run(answers) {
  const io = fakeKeyboard([...answers]);
  await runOwnerDialog(io);
  return io;
}

async function readUsers() {
  const { rows } = await pool.query(
    'SELECT id, name, email, role, password_hash, password_version FROM users ORDER BY id'
  );
  return rows;
}

async function count(table) {
  const { rows } = await pool.query(`SELECT count(*)::int AS rows FROM ${table}`);
  return rows[0].rows;
}

async function readActions() {
  const { rows } = await pool.query('SELECT action FROM audit_log ORDER BY id');
  return rows.map((row) => row.action);
}

const logIn = (email, password) =>
  request(app).post('/api/auth/login').send({ email, password });

// Nothing that was typed hidden, and nothing that is stored, is ever written to the screen.
function expectNoSecrets(screen, users) {
  expect(screen).not.toContain(PASSWORD);
  for (const user of users) expect(screen).not.toContain(user.password_hash);
}

test('makes the owner, and stores the key encrypted and the recovery codes hashed', async () => {
  const io = await run(NEW_OWNER);

  const [owner] = await readUsers();
  expect(owner).toMatchObject({ email: 'lucky@example.com', role: 'OWNER_ADMIN' });
  const { rows } = await pool.query('SELECT * FROM owner_login');
  const { key, setupKey, recoveryCodes } = readScreen(io.screen);
  expect(unseal(rows[0].totp_secret)).toEqual(key);
  expect(rows[0].totp_secret).not.toContain(setupKey.replaceAll(' ', ''));
  expect(recoveryCodes).toHaveLength(8);
  expect(rows[0].recovery_hashes).toEqual(recoveryCodes.map(hashRecoveryCode));
  // The code that proved the app cannot be used again.
  expect(Number(rows[0].last_step)).toBeGreaterThan(0);
  expect((await logIn('lucky@example.com', PASSWORD)).status).toBe(200);
  expect(await readActions()).toEqual(['owner_created']);
  expectNoSecrets(io.screen, await readUsers());
  // The setup key and the recovery codes are shown once, at their step.
  expect(io.screen.split(setupKey)).toHaveLength(2);
  expect(io.screen.indexOf(recoveryCodes[0])).toBeGreaterThan(io.screen.indexOf('6 digits'));
});

test('saves nothing until the app shows a right code', async () => {
  const io = fakeKeyboard([...NEW_OWNER.slice(0, 4), '12345', '']);

  await expect(runOwnerDialog(io)).rejects.toThrow('Stopped. Nothing was saved.');

  expect(io.screen).toContain('That code is not right.');
  expect(await count('users')).toBe(0);
  expect(await count('owner_login')).toBe(0);
});

test('refuses the demo address, a short password and two that differ', async () => {
  const io = await run([
    'demo@example.com',
    'not an address',
    'lucky@example.com',
    'Lucky',
    'fourteen chars',
    PASSWORD,
    'another long password',
    PASSWORD,
    PASSWORD,
    APP_CODE,
  ]);

  expect(io.screen).toContain('Use your own address');
  expect(io.screen).toContain('Please enter a valid email.');
  expect(io.screen).toContain('Use at least 15 characters.');
  expect(io.screen).toContain('The two passwords differ.');
  expect(await readUsers()).toHaveLength(1);
});

test('an account that exists keeps its diary and name, and its logins end', async () => {
  const stranger = await logInAs('lucky');
  await stranger.post('/api/readings').send({ date: '2026-10-15', slot: 'after_lunch', value: 120 });

  const io = await run(['lucky@example.com', 'yes', PASSWORD, PASSWORD, APP_CODE]);

  expect(io.screen).toContain('This address has an account');
  expect(await readUsers()).toMatchObject([{ name: 'lucky', role: 'OWNER_ADMIN' }]);
  expect(await count('readings')).toBe(1);
  expect((await stranger.get('/api/auth/me')).status).toBe(401);
  expect((await logIn('lucky@example.com', 'long-enough')).status).toBe(401);
});

test('an account that is not theirs stays as it is', async () => {
  await logInAs('lucky');
  const before = await readUsers();

  await expect(run(['lucky@example.com', 'no'])).rejects.toThrow('Nothing was saved');

  expect(await readUsers()).toEqual(before);
});

test('gives the owner a new phone, which ends the console sessions and the old codes', async () => {
  const first = await run(NEW_OWNER);
  const [owner] = await readUsers();
  await pool.query(
    "INSERT INTO owner_sessions (token_hash, user_id, login_id) VALUES ('x', $1, gen_random_uuid())",
    [owner.id]
  );
  await pool.query('UPDATE owner_login SET tries = 5, tried_at = now()');

  const second = await run(['1', APP_CODE]);

  const { rows } = await pool.query('SELECT * FROM owner_login');
  expect(unseal(rows[0].totp_secret)).toEqual(readScreen(second.screen).key);
  expect(rows[0].recovery_hashes).not.toContain(
    hashRecoveryCode(readScreen(first.screen).recoveryCodes[0])
  );
  expect(rows[0].tries).toBe(0);
  expect(await count('owner_sessions')).toBe(0);
  expect(await readActions()).toEqual(['owner_created', 'owner_new_phone']);
});

test('gives the owner a new password, which ends every login', async () => {
  await run(NEW_OWNER);
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'lucky@example.com', password: PASSWORD });

  const io = await run(['2', 'another long password', 'another long password']);

  expect((await agent.get('/api/auth/me')).status).toBe(401);
  expect((await logIn('lucky@example.com', 'another long password')).status).toBe(200);
  expect(io.screen).not.toContain('another long password');
  expect(await readActions()).toEqual(['owner_created', 'owner_new_password']);
});

test('moves the owner to another account: there is never a second one', async () => {
  await run(NEW_OWNER);
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'lucky@example.com', password: PASSWORD });

  await run(['3', 'new@example.com', 'New Owner', PASSWORD, PASSWORD, APP_CODE]);

  const users = await readUsers();
  expect(users.map((user) => [user.email, user.role])).toEqual([
    ['lucky@example.com', 'USER'],
    ['new@example.com', 'OWNER_ADMIN'],
  ]);
  const { rows } = await pool.query('SELECT user_id FROM owner_login');
  expect(rows).toEqual([{ user_id: users[1].id }]);
  expect((await agent.get('/api/auth/me')).status).toBe(401);
  expect(await readActions()).toEqual(['owner_created', 'owner_moved']);
});

test('does not move the owner to the same account', async () => {
  await run(NEW_OWNER);

  // It stops at the address, before a password or a code is asked.
  const moving = run(['3', 'lucky@example.com']);

  await expect(moving).rejects.toThrow('That account is the owner already.');
  expect(await readActions()).toEqual(['owner_created']);
});

test('removes the owner, and nothing that only the owner could undo stays', async () => {
  await run(NEW_OWNER);
  await logInAs('ann');
  await pool.query("UPDATE users SET disabled_at = now() WHERE name = 'ann'");
  await pool.query(
    `INSERT INTO events (at, kind, name, browser, system, device)
     VALUES (now(), 'account', 'login_failed', 'other', 'other', 'computer')`
  );

  const io = await run(['4', 'yes']);

  // The number is on the screen before the question to go on.
  const said = io.screen.indexOf('Disabled accounts that can log in again after this: 1.');
  expect(said).toBeGreaterThan(-1);
  expect(said).toBeLessThan(io.screen.indexOf('Remove the owner?'));
  expect((await readUsers()).map((user) => user.role)).toEqual(['USER', 'USER']);
  expect((await pool.query('SELECT 1 FROM users WHERE disabled_at IS NOT NULL')).rows).toEqual([]);
  for (const table of ['owner_login', 'owner_sessions', 'logins', 'events']) {
    expect(await count(table)).toBe(0);
  }
  expect(await readActions()).toEqual(['owner_created', 'owner_removed']);
});

test.each([[['']], [['9']], [['4', 'no']]])('changes nothing with %o', async (answers) => {
  await run(NEW_OWNER);
  const before = await readUsers();

  await expect(run(answers)).rejects.toThrow('Nothing was saved');

  expect(await readUsers()).toEqual(before);
});

test('asks for the database and its JWT_SECRET before anything of the app is loaded', async () => {
  const env = { DATABASE_URL: 'local', JWT_SECRET: 'local' };

  await chooseDatabase(fakeKeyboard(['']), env);
  expect(env).toEqual({ DATABASE_URL: 'local', JWT_SECRET: 'local' });

  const url = 'postgresql://user:pw@example.com/sweety';
  const io = fakeKeyboard([url, 'the secret of that server']);
  await chooseDatabase(io, env);
  expect(env).toEqual({ DATABASE_URL: url, JWT_SECRET: 'the secret of that server' });
  expect(io.screen).not.toContain('pw@');

  await expect(chooseDatabase(fakeKeyboard(['not an address']), env)).rejects.toThrow('not the address');
  await expect(chooseDatabase(fakeKeyboard([url, '']), env)).rejects.toThrow('JWT_SECRET is needed');
});

test('what is typed is shown only for an open question, never for a hidden one', async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  let screen = '';
  output.on('data', (chunk) => {
    screen += chunk;
  });
  const io = openPrompt(input, output);

  const password = io.askHidden('Password: ');
  input.write('secrem\x7ft word\r');
  expect(await password).toBe('secret word');
  expect(screen).toBe('Password: \n');

  const name = io.ask('Name: ');
  input.write('Lucky\r');
  expect(await name).toBe('Lucky');
  expect(screen).toContain('Lucky');

  // The arrow up brings nothing back: there is no history.
  const again = io.askHidden('Again: ');
  input.write('\x1b[A\r');
  expect(await again).toBe('');
  io.close();
});

test.each([
  ['takes no argument', ['my-password'], 'takes no arguments'],
  ['needs a keyboard', [], 'it needs a keyboard'],
])('the command %s', (name, args, message) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['db/owner.js', ...args], {
    encoding: 'utf8',
    input: 'typed\n',
  });

  expect(status).toBe(1);
  expect(stdout).toBe('');
  expect(stderr).toContain(message);
  expect(stderr).not.toContain('my-password');
});

test('what was counted about an account goes when it becomes the owner', async () => {
  await logInAs('ann');
  await pool.query(
    `INSERT INTO events (at, kind, name, user_id, browser, system, device)
     SELECT now(), e.kind, e.event, users.id, 'other', 'other', 'computer' FROM users,
       (VALUES ('usage', 'reading_added'), ('account', 'logged_in')) AS e(kind, event)`
  );

  await run(['ann@example.com', 'yes', PASSWORD, PASSWORD, APP_CODE, 'yes']);

  const { rows } = await pool.query('SELECT name FROM events');
  expect(rows).toEqual([{ name: 'logged_in' }]);
});
