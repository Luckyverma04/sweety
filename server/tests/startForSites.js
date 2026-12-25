// Starts the server for the browser tests of the two sites (e2e/sites-tests): as in production, with
// NODE_ENV=production, but on the emptied test database, with an owner, and with no email leaving
// this computer. The emails are at http://localhost:FAKE_INBOX_PORT/?to=ann@example.com.
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import dotenv from 'dotenv';
import { fakeBrevo, getEmails } from './fakeBrevo.js';

dotenv.config({ quiet: true });
const { DATABASE_URL, TEST_DATABASE_URL } = process.env;
const testDatabase = URL.parse(TEST_DATABASE_URL ?? '');
// It empties the database, so it must be the one of the tests, on this computer.
if (
  !['localhost', '127.0.0.1'].includes(testDatabase?.hostname) ||
  testDatabase.pathname === URL.parse(DATABASE_URL ?? '')?.pathname
) {
  throw new Error('TEST_DATABASE_URL must be a database of its own on this computer.');
}

Object.assign(process.env, {
  NODE_ENV: 'production',
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: randomBytes(32).toString('hex'),
  EMAIL_VERIFICATION: 'true',
  BREVO_API_KEY: 'not-a-real-key',
  BREVO_SENDER_EMAIL: 'sweety@example.com',
  BREVO_SENDER_NAME: 'Sweety',
});
globalThis.fetch = fakeBrevo;

createServer((request, response) => {
  const address = new URL(request.url, 'http://localhost').searchParams.get('to');
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(getEmails(address)));
}).listen(Number(process.env.FAKE_INBOX_PORT), '127.0.0.1');

// Imported only now, because they read the settings above when they load.
const { createTables } = await import('../db/createTables.js');
const { emptyWithOwner } = await import('./emptyWithOwner.js');
await createTables();
await emptyWithOwner();
await import('../src/server.js');
