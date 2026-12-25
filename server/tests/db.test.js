import { once } from 'node:events';
import { connect, createServer } from 'node:net';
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

// Stands between a new pool and the test database, and can stop passing anything on. The
// connections stay open either way, as with a database that has gone silent.
async function startProxy() {
  const target = new URL(config.databaseUrl);
  const sockets = [];
  const state = { isSilent: false };
  const server = createServer((client) => {
    const database = connect(Number(target.port || 5432), target.hostname);
    sockets.push(client, database);
    client.on('data', (data) => !state.isSilent && database.write(data));
    database.on('data', (data) => !state.isSilent && client.write(data));
    client.on('error', () => {});
    database.on('error', () => {});
  });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  const url = new URL(target);
  url.host = `127.0.0.1:${server.address().port}`;
  const close = () => {
    sockets.forEach((socket) => socket.destroy());
    server.close();
  };
  return { state, url: url.href, close };
}

test('a transaction on a silent connection fails after one wait, and leaves nothing open', async () => {
  const LIMIT = 1_000;
  const proxy = await startProxy();
  vi.stubEnv('TEST_DATABASE_URL', proxy.url);
  vi.resetModules();
  const { inTransaction, pool: slowPool } = await import('../src/db.js');
  slowPool.options.query_timeout = LIMIT;
  const start = performance.now();

  const work = inTransaction(async (client) => {
    proxy.state.isSilent = true;
    await client.query('SELECT 1');
  });

  await expect(work).rejects.toThrow('Query read timeout');
  expect(performance.now() - start).toBeLessThan(LIMIT * 1.8);
  expect(slowPool.totalCount).toBe(0);
  proxy.close();
  await slowPool.end();
  vi.unstubAllEnvs();
});
