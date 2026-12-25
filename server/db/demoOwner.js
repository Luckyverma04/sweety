// npm run demo:owner: the Control Center with invented people, to look at it and to take pictures.
// It empties its own database, makes an invented owner and starts the API. Start the client with
// npm run dev as usual.
import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import { findStartProblem } from './checkDemoStart.js';
import { chooseDemoDatabase } from './demoDatabase.js';

dotenv.config({ quiet: true });
process.env.DATABASE_URL = chooseDemoDatabase(process.env);
// Emails are "sent" to nowhere, so that the page about them has something to show.
Object.assign(process.env, {
  EMAIL_VERIFICATION: 'true',
  BREVO_API_KEY: 'not-a-real-key',
  BREVO_SENDER_EMAIL: 'sweety@example.com',
  BREVO_SENDER_NAME: 'Sweety',
});
globalThis.fetch = async () => Response.json({}, { status: 201 });

// Imported only now, because config.js reads the values above when it is loaded.
const { config } = await import('../src/config.js');
const problem = await findStartProblem(config);
if (problem) {
  console.error(problem);
  process.exit(1);
}
const { pool } = await import('../src/db.js');
const { createOwner } = await import('../src/services/ownerAccount.js');
const { randomBase32, toBase32 } = await import('../src/utils/totp.js');
const { makeRecoveryCodes } = await import('../src/utils/recoveryCodes.js');
const { createTables } = await import('./createTables.js');
const { fillWithInventedData } = await import('./demoData.js');

await createTables();
// The audit log refuses to be emptied, so its triggers are off for this.
await pool.query(`ALTER TABLE audit_log DISABLE TRIGGER USER;
  TRUNCATE users, cancelled_logins, email_codes, registrations, events, email_log,
    request_stats, server_errors, app_settings, reminder_settings, reminders, audit_log RESTART IDENTITY CASCADE;
  ALTER TABLE audit_log ENABLE TRIGGER USER`);

const password = randomBase32(20);
const key = randomBytes(20);
const recoveryCodes = makeRecoveryCodes();
await createOwner({
  email: 'owner@example.com',
  name: 'Owner',
  password,
  secondStep: { key, step: 0, recoveryCodes },
});
await fillWithInventedData(pool);

process.stdout.write(`
Invented data is ready. This owner opens nothing but this demo.
  Email:          owner@example.com
  Password:       ${password}
  Setup key:      ${toBase32(key)}
  Recovery codes: ${recoveryCodes.join(' ')}
`);
await import('../src/server.js');
