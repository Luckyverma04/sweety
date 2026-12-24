import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createTables } from '../db/createTables.js';
import { pool } from '../src/db.js';

// CREATE TABLE IF NOT EXISTS keeps old tables, so drop them to test the current schema.sql.
beforeAll(async () => {
  await pool.query('DROP TABLE IF EXISTS readings, users, cancelled_logins, email_codes, registrations');
  await createTables();
});

beforeEach(async () => {
  await pool.query('TRUNCATE users, readings, cancelled_logins, email_codes, registrations RESTART IDENTITY');
});

afterAll(() => pool.end());
