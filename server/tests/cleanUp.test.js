import { expect, test } from 'vitest';
import { pool } from '../src/db.js';
import { cleanUp } from '../src/services/cleanUp.js';

test('without an owner it deletes old registrations and codes, and keeps the hourly limit', async () => {
  await pool.query(
    `INSERT INTO registrations (email, name, password_hash, created_at) VALUES
       ('old@example.com', 'old', 'x', now() - interval '25 hours'),
       ('new@example.com', 'new', 'x', now() - interval '23 hours');
     INSERT INTO email_codes (email, purpose, expires_at, next_email_at) VALUES
       ('old@example.com', 'register', now() - interval '2 hours', now() - interval '2 hours'),
       ('waits@example.com', 'register', now() - interval '2 hours', now() - interval '30 minutes'),
       ('works@example.com', 'register', now() + interval '1 minute', now() - interval '2 hours')`
  );

  await cleanUp();

  const registrations = await pool.query('SELECT name FROM registrations');
  expect(registrations.rows).toEqual([{ name: 'new' }]);
  const codes = await pool.query('SELECT email FROM email_codes ORDER BY email COLLATE "C"');
  expect(codes.rows.map((row) => row.email)).toEqual(['waits@example.com', 'works@example.com']);
});
