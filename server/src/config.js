import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config({ quiet: true });

const required = ['DATABASE_URL', 'JWT_SECRET'];

const isTest = process.env.NODE_ENV === 'test';

// Reads the name from the URL. It does not connect.
function getDatabaseName(url) {
  return new Client({ connectionString: url }).database;
}

// NODE_ENV is "test" only under Vitest, so the app itself can start without a test database.
if (isTest) {
  required.push('TEST_DATABASE_URL');
}

const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(
    `Missing environment variables: ${missing.join(', ')}. ` +
      'Copy server/.env.example to server/.env and fill them in.'
  );
}

if (
  isTest &&
  getDatabaseName(process.env.TEST_DATABASE_URL) === getDatabaseName(process.env.DATABASE_URL)
) {
  throw new Error(
    'TEST_DATABASE_URL and DATABASE_URL must use different database names, ' +
      'because the tests empty the tables.'
  );
}

// The text in .env.example. The repo is public, so anyone could forge a login with it.
const EXAMPLE_JWT_SECRET = 'replace_with_a_long_random_text';
// Anyone with an account has a token, and can try to guess a short secret with it.
const MIN_SECRET_LENGTH = 32;

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && process.env.JWT_SECRET === EXAMPLE_JWT_SECRET) {
  throw new Error(
    'JWT_SECRET is still the example from server/.env.example. Set your own long random text.'
  );
}

if (isProduction && process.env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
  throw new Error(
    `JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters in production. ` +
      'server/.env.example shows how to make one.'
  );
}

// A limit that is not a number would never be reached, so a typing mistake must stop the server.
function readWholeNumber(name, standard) {
  const value = Number(process.env[name] || standard);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a whole number, or empty for ${standard}.`);
  }
  return value;
}

export const config = {
  isProduction,
  port: Number(process.env.PORT || 4000),
  databaseUrl: isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  loginLimit: readWholeNumber('LOGIN_LIMIT', 10),
  registerLimit: readWholeNumber('REGISTER_LIMIT', 20),
  proxyCount: readWholeNumber('TRUST_PROXY', 0),
  isDemoSeedAllowed: process.env.ALLOW_DEMO_SEED === 'true',
};
