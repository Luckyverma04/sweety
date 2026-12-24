import request from 'supertest';
import { expect, test } from 'vitest';
import { createTables } from '../db/createTables.js';
import { seedDemoUser } from '../db/seedDemoUser.js';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

const DEMO = { email: 'demo@example.com', password: 'demo-password' };

// Turns the tables back into those of the first version of Sweety: users and readings only.
function removeNewParts() {
  return pool.query(`DROP TABLE cancelled_logins, email_codes, registrations;
    ALTER TABLE users DROP COLUMN password_version`);
}

async function listColumns() {
  const { rows } = await pool.query(
    `SELECT table_name, column_name, data_type, is_nullable, column_default
     FROM information_schema.columns WHERE table_schema = 'public'
     ORDER BY table_name, column_name`
  );
  return rows;
}

async function readData() {
  const users = await pool.query(
    'SELECT id, name, email, password_hash, created_at FROM users ORDER BY id'
  );
  const readings = await pool.query('SELECT * FROM readings ORDER BY id');
  return { users: users.rows, readings: readings.rows };
}

test('db:setup brings an old database up to date, twice, and changes no user and no reading', async () => {
  const newColumns = await listColumns();
  await seedDemoUser('2026-10-15');
  await removeNewParts();
  const before = await readData();

  await createTables();
  await createTables();

  expect(await listColumns()).toEqual(newColumns);
  expect(await readData()).toEqual(before);
  expect(before.readings).toHaveLength(178);
});

test('users from before can log in with emails on, and need no code', async () => {
  await seedDemoUser('2026-10-15');
  await removeNewParts();
  await createTables();
  config.isEmailOn = true;

  expect((await request(app).post('/api/auth/login').send(DEMO)).status).toBe(200);
  config.isEmailOn = false;
});
