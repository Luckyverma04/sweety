import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createTables } from '../db/createTables.js';
import { pool } from '../src/db.js';

// CREATE TABLE IF NOT EXISTS keeps old tables, so drop them to test the current schema.sql.
beforeAll(async () => {
  await pool.query('DROP TABLE IF EXISTS readings, users');
  await createTables();
});

beforeEach(async () => {
  await pool.query('TRUNCATE users, readings RESTART IDENTITY');
});

afterAll(() => pool.end());
