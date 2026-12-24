import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// Fake URLs: loading the config never connects to a database.
const REAL_URL = 'postgresql://user:password@localhost:5432/app';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('DATABASE_URL', REAL_URL);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function loadConfig(testDatabaseUrl) {
  vi.stubEnv('TEST_DATABASE_URL', testDatabaseUrl);
  return import('../src/config.js');
}

test('refuses to run tests without TEST_DATABASE_URL', async () => {
  await expect(loadConfig('')).rejects.toThrow('Missing environment variables: TEST_DATABASE_URL');
});

test('refuses the same URL for tests', async () => {
  await expect(loadConfig(REAL_URL)).rejects.toThrow('must use different database names');
});

test('refuses the same database name on another host', async () => {
  const sameName = 'postgresql://user:password@127.0.0.1:5432/app';

  await expect(loadConfig(sameName)).rejects.toThrow('must use different database names');
});

test('uses the test database when the name is different', async () => {
  const testUrl = 'postgresql://user:password@localhost:5432/app_test';

  const { config } = await loadConfig(testUrl);

  expect(config.databaseUrl).toBe(testUrl);
});

function loadWithExampleSecret(nodeEnv) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.stubEnv('JWT_SECRET', 'replace_with_a_long_random_text');
  return import('../src/config.js');
}

test('refuses the example JWT secret in production', async () => {
  await expect(loadWithExampleSecret('production')).rejects.toThrow('JWT_SECRET is still the example');
});

test('starts with the example JWT secret in development', async () => {
  const { config } = await loadWithExampleSecret('development');

  expect(config.databaseUrl).toBe(REAL_URL);
});

// The placeholder is written in config.js too, so changing one file alone would switch off the check.
test('refuses the JWT secret written in .env.example in production', async () => {
  const example = dotenv.parse(readFileSync(new URL('../.env.example', import.meta.url)));
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('JWT_SECRET', example.JWT_SECRET);

  await expect(import('../src/config.js')).rejects.toThrow('JWT_SECRET is still the example');
});

function loadWithSecret(nodeEnv, secret) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.stubEnv('JWT_SECRET', secret);
  return import('../src/config.js');
}

test.each(['secret', 'a'.repeat(31)])('refuses the short JWT secret %s in production', async (secret) => {
  await expect(loadWithSecret('production', secret)).rejects.toThrow(
    'JWT_SECRET must have at least 32 characters'
  );
});

test('starts with 32 characters in production, and with fewer in development', async () => {
  expect((await loadWithSecret('production', 'a'.repeat(32))).config.isProduction).toBe(true);
  vi.resetModules();
  expect((await loadWithSecret('development', 'secret')).config.isProduction).toBe(false);
});

test.each(['ten', '-1', '2.5'])('refuses %s as a login limit', async (limit) => {
  vi.stubEnv('LOGIN_LIMIT', limit);

  await expect(loadConfig('postgresql://user:password@localhost:5432/app_test')).rejects.toThrow(
    'LOGIN_LIMIT must be a whole number'
  );
});

test('has limits for logins and registrations without any setting', async () => {
  for (const name of ['LOGIN_LIMIT', 'REGISTER_LIMIT', 'TRUST_PROXY']) vi.stubEnv(name, '');

  const { config } = await loadConfig('postgresql://user:password@localhost:5432/app_test');

  expect(config).toMatchObject({ loginLimit: 10, registerLimit: 20, proxyCount: 0 });
});
