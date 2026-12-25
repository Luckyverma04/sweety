import { once } from 'node:events';
import { Client } from 'pg';
import { expect, test, vi } from 'vitest';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

test('keeps an unused connection for a minute, and gives up connecting after 8 seconds', () => {
  expect(pool.options).toMatchObject({
    idleTimeoutMillis: 60_000,
    connectionTimeoutMillis: 8_000,
  });
});

test('a connection that the database has closed does not break the next request', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rows } = await pool.query('SELECT pg_backend_pid() AS pid');
  const lost = once(pool, 'error');

  // From a second connection, as a hosted database does when it goes to sleep.
  const other = new Client({ connectionString: config.databaseUrl });
  await other.connect();
  await other.query('SELECT pg_terminate_backend($1)', [rows[0].pid]);
  await other.end();
  await lost;

  const after = await pool.query('SELECT 1 AS ok');
  expect(after.rows).toEqual([{ ok: 1 }]);
  log.mockRestore();
});
