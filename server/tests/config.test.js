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

const BREVO = {
  BREVO_API_KEY: 'key',
  BREVO_SENDER_EMAIL: 'sweety@example.com',
  BREVO_SENDER_NAME: 'Sweety',
};

function loadWithEmail(settings) {
  vi.stubEnv('JWT_SECRET', 'a'.repeat(32));
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  return import('../src/config.js');
}

test('needs no email settings, except in production, where the choice must be written out', async () => {
  const settings = { EMAIL_VERIFICATION: '', BREVO_API_KEY: '' };

  expect((await loadWithEmail({ ...settings, NODE_ENV: 'development' })).config.isEmailOn).toBe(false);
  vi.resetModules();
  await expect(loadWithEmail({ ...settings, NODE_ENV: 'production' })).rejects.toThrow(
    'EMAIL_VERIFICATION must be true or false'
  );
});

test.each(['yes', 'TRUE', '1', 'false '])('refuses %j as EMAIL_VERIFICATION', async (value) => {
  await expect(loadWithEmail({ ...BREVO, EMAIL_VERIFICATION: value })).rejects.toThrow(
    'EMAIL_VERIFICATION must be true or false'
  );
});

test.each(Object.keys(BREVO))('does not start with emails on and without %s', async (name) => {
  const settings = { ...BREVO, NODE_ENV: 'production', EMAIL_VERIFICATION: 'true' };

  expect((await loadWithEmail(settings)).config.isEmailOn).toBe(true);
  vi.resetModules();
  await expect(loadWithEmail({ ...settings, [name]: '' })).rejects.toThrow(
    `Missing environment variables: ${name}`
  );
});

test.each(['key\nsecret', 'key secret', 'key…'])(
  'refuses the key %j without repeating it',
  async (key) => {
    const settings = { ...BREVO, EMAIL_VERIFICATION: 'true', BREVO_API_KEY: key };

    const error = await loadWithEmail(settings).catch((failure) => failure);

    expect(error.message).toContain('BREVO_API_KEY has a space');
    expect(error.message).not.toContain('secret');
  }
);

test('has rules for the codes without any setting', async () => {
  const names = ['OTP_EXPIRY_MINUTES', 'OTP_RESEND_COOLDOWN_SECONDS', 'OTP_MAX_ATTEMPTS'];

  const { config } = await loadWithEmail(Object.fromEntries(names.map((name) => [name, ''])));

  expect(config).toMatchObject({ codeMinutes: 5, resendSeconds: 60, codeAttempts: 5 });
});

function loadWithAppUrl(address) {
  vi.stubEnv('APP_URL', address);
  return loadConfig('postgresql://user:password@localhost:5432/app_test');
}

test.each([
  ['', undefined],
  ['https://main.abc.amplifyapp.com', 'https://main.abc.amplifyapp.com'],
  ['https://Sweety.example.com:443/', 'https://sweety.example.com'],
  ['http://localhost:5173', 'http://localhost:5173'],
])('reads APP_URL %j', async (address, origin) => {
  const { config } = await loadWithAppUrl(address);

  expect(config.appOrigin).toBe(origin);
});

test.each([
  'sweety.example.com',
  'ftp://sweety.example.com',
  'https://sweety.example.com/app',
  'https://sweety.example.com?page=1',
  'https://name@sweety.example.com',
])('does not start with %s as APP_URL', async (address) => {
  await expect(loadWithAppUrl(address)).rejects.toThrow('APP_URL must be an address');
});

test.each([
  ['', '', undefined],
  ['', 'https://sweety.example.com', 'https://sweety.example.com'],
  ['https://api.example.org/', '', 'https://api.example.org'],
  ['https://api.example.org', 'https://sweety.example.com', 'https://api.example.org'],
])('a link to the server with API_URL %j and APP_URL %j leads to %s', async (api, app, origin) => {
  vi.stubEnv('API_URL', api);
  const { getLinkOrigin } = await loadWithAppUrl(app);

  expect(getLinkOrigin()).toBe(origin);
});

test('does not start with a path in API_URL', async () => {
  vi.stubEnv('API_URL', 'https://api.example.org/api');

  await expect(loadWithAppUrl('')).rejects.toThrow('API_URL must be an address');
});

test('does not start with reminder emails on two addresses and no address of its own for the link', async () => {
  vi.stubEnv('FRONTEND_URL', 'https://app.example.com');
  vi.stubEnv('REMINDER_SECRET', 'a'.repeat(32));

  const email = {
    EMAIL_VERIFICATION: 'true',
    BREVO_API_KEY: 'key',
    BREVO_SENDER_EMAIL: 'sweety@example.com',
    BREVO_SENDER_NAME: 'Sweety',
  };

  await expect(loadWithEmail(email)).rejects.toThrow('need API_URL');
  // APP_URL left at the client's address, without API_URL.
  vi.resetModules();
  vi.stubEnv('APP_URL', 'https://app.example.com');
  await expect(loadWithEmail(email)).rejects.toThrow('need API_URL');
  // API_URL set to the client's address.
  vi.resetModules();
  vi.stubEnv('APP_URL', '');
  vi.stubEnv('API_URL', 'https://app.example.com');
  await expect(loadWithEmail(email)).rejects.toThrow('need API_URL');
  vi.resetModules();
  vi.stubEnv('API_URL', 'https://api.example.org');
  await expect(loadWithEmail(email)).resolves.toBeDefined();
});

// With 0, no code would ever work, or two clicks would send two emails of which one code works.
test.each(['OTP_EXPIRY_MINUTES', 'OTP_MAX_ATTEMPTS', 'OTP_RESEND_COOLDOWN_SECONDS'])(
  'does not start with 0 as %s',
  async (name) => {
    await expect(loadWithEmail({ [name]: '0' })).rejects.toThrow(
      `${name} must be a whole number from 1`
    );
    vi.resetModules();
    await expect(loadWithEmail({ [name]: '1' })).resolves.toBeDefined();
  }
);

function loadWithReminderSecret(secret) {
  vi.stubEnv('REMINDER_SECRET', secret);
  return loadConfig('postgresql://user:password@localhost:5432/app_test');
}

test.each(['short', 'a'.repeat(31), `${'a'.repeat(32)} b`])(
  'does not start with %j as REMINDER_SECRET',
  async (secret) => {
    await expect(loadWithReminderSecret(secret)).rejects.toThrow('at least 32 characters');
  }
);

test.each([
  ['', undefined],
  ['a'.repeat(32), 'a'.repeat(32)],
])('reads REMINDER_SECRET %j', async (secret, expected) => {
  const { config } = await loadWithReminderSecret(secret);

  expect(config.reminderSecret).toBe(expected);
});
