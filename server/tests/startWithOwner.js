// Starts the server for the browser tests of the Control Center: an emptied test database with one
// owner whose password and key the tests know.
import { pool } from '../src/db.js';
import { createOwner } from '../src/services/ownerAccount.js';
import { E2E_OWNER } from './e2eOwner.js';

if (process.env.NODE_ENV !== 'test') throw new Error('Only for the test database.');

// The audit log refuses to be emptied, so its triggers are off for this.
await pool.query(`ALTER TABLE audit_log DISABLE TRIGGER USER;
  TRUNCATE users, cancelled_logins, email_codes, registrations, events, email_log,
    request_stats, server_errors, app_settings, audit_log RESTART IDENTITY CASCADE;
  ALTER TABLE audit_log ENABLE TRIGGER USER`);
const { key, recoveryCodes, ...account } = E2E_OWNER;
await createOwner({ ...account, secondStep: { key: Buffer.from(key), step: 0, recoveryCodes } });

// Last, so that the server starts only once the owner is there.
await import('../src/server.js');
