import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createTables } from '../db/createTables.js';
import { pool } from '../src/db.js';
import { resetRecording } from '../src/services/record.js';

const TABLES = `readings, users, cancelled_logins, email_codes, registrations, owner_login,
  owner_sessions, logins, audit_log, events,
  email_log, request_stats, server_errors,
  app_settings, feedback, reminder_settings, reminders`;

// CREATE TABLE IF NOT EXISTS keeps old tables, so drop them to test the current schema.sql.
beforeAll(async () => {
  await pool.query(`DROP TABLE IF EXISTS ${TABLES}`);
  await createTables();
});

// The audit log refuses to be emptied, so its triggers are off while the tables are cleared.
beforeEach(async () => {
  // Events that wait in memory belong to the test before.
  resetRecording();
  await pool.query(`ALTER TABLE audit_log DISABLE TRIGGER USER;
    TRUNCATE ${TABLES} RESTART IDENTITY;
    ALTER TABLE audit_log ENABLE TRIGGER USER`);
});

afterAll(() => pool.end());
