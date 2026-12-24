import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { checkDemoSeed } from '../db/checkDemoSeed.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

const LOCAL_URL = 'postgresql://user:password@localhost:5432/app';
const REMOTE_URL = 'postgresql://user:password@db.example.com:5432/app';

test.each([
  LOCAL_URL,
  'postgresql://user:password@127.0.0.1:5433/app',
  'postgresql://user:password@[::1]:5432/app',
  'postgresql://user@/app?host=/var/run/postgresql',
])('allows the demo user in %s', (databaseUrl) => {
  expect(() => checkDemoSeed({ databaseUrl })).not.toThrow();
});

test.each([
  ['in production', { isProduction: true, databaseUrl: LOCAL_URL }],
  ['on another computer', { databaseUrl: REMOTE_URL }],
  ['on a computer with localhost in its name', { databaseUrl: REMOTE_URL.replace('db.', 'localhost.') }],
])('refuses the demo user %s, unless it is allowed', (name, settings) => {
  expect(() => checkDemoSeed(settings)).toThrow('ALLOW_DEMO_SEED=true');
  expect(() => checkDemoSeed({ ...settings, isDemoSeedAllowed: true })).not.toThrow();
});

// Runs the real script on the test database, as npm run db:seed does.
function runSeed(env) {
  return new Promise((resolve) => {
    const file = fileURLToPath(new URL('../db/seed.js', import.meta.url));
    const options = {
      env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: config.databaseUrl, JWT_SECRET: 'x'.repeat(32), ...env },
    };
    execFile(process.execPath, [file], options, (error, output, errors) => resolve({ error, output, errors }));
  });
}

test('npm run db:seed changes nothing in production, unless it is allowed', async () => {
  const countUsers = async () => (await pool.query('SELECT id FROM users')).rows.length;

  expect((await runSeed({ ALLOW_DEMO_SEED: 'false' })).errors).toContain('ALLOW_DEMO_SEED=true');
  expect(await countUsers()).toBe(0);
  expect((await runSeed({ ALLOW_DEMO_SEED: 'true' })).error).toBeNull();
  expect(await countUsers()).toBe(1);
});
