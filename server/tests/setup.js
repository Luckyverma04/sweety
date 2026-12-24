import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createTables } from '../db/createTables.js';
import { pool } from '../src/db.js';

beforeAll(createTables);

beforeEach(async () => {
  await pool.query('TRUNCATE users, readings RESTART IDENTITY');
});

afterAll(() => pool.end());
