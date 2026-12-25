import { once } from 'node:events';
import { connect, createServer } from 'node:net';
import { Client } from 'pg';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

test('keeps an unused connection for a minute, and gives up after 8 seconds', () => {
  expect(pool.options).toMatchObject({
    idleTimeoutMillis: 60_000,
    connectionTimeoutMillis: 8_000,
    query_timeout: 8_000,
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
  // Our own listener has heard of it. Without one, this would crash the server.
  expect(log).toHaveBeenCalledWith('Lost a database connection:', expect.any(String));

  const after = await pool.query('SELECT 1 AS ok');
  expect(after.rows).toEqual([{ ok: 1 }]);
  log.mockRestore();
});

describe('a database that stops answering, or is slow', () => {
  // Much shorter than 8 seconds, so that the tests do not have to wait that long.
  const LIMIT = 1_000;
  let proxy;
  let slowPool;
  let inTransaction;

  // Stands between a new pool and the test database. It can stop passing anything on, or wait
  // before it passes on an answer. The connections stay open either way.
  async function startProxy() {
    const target = new URL(config.databaseUrl);
    const sockets = [];
    const state = { isSilent: false, delay: 0, silentAt: null };
    const server = createServer((client) => {
      const database = connect(Number(target.port || 5432), target.hostname);
      sockets.push(client, database);
      client.on('data', (data) => {
        if (state.silentAt && data.includes(state.silentAt)) state.isSilent = true;
        if (!state.isSilent) database.write(data);
      });
      database.on('data', (data) => {
        setTimeout(() => !state.isSilent && client.write(data), state.delay);
      });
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

  // The app's own pool, connected through the proxy.
  async function startPool() {
    proxy = await startProxy();
    vi.stubEnv('TEST_DATABASE_URL', proxy.url);
    vi.resetModules();
    ({ pool: slowPool, inTransaction } = await import('../src/db.js'));
    slowPool.options.query_timeout = LIMIT;
  }

  afterEach(async () => {
    proxy.close();
    await slowPool.end();
    vi.unstubAllEnvs();
  });

  test('a query on an open connection fails, and the connection is not used again', async () => {
    await startPool();
    await slowPool.query('SELECT 1');
    expect(slowPool.idleCount).toBe(1);
    proxy.state.isSilent = true;

    await expect(slowPool.query('SELECT 1')).rejects.toThrow('Query read timeout');

    expect(slowPool.totalCount).toBe(0);
    proxy.state.isSilent = false;
    expect((await slowPool.query('SELECT 1 AS ok')).rows).toEqual([{ ok: 1 }]);
  });

  test('neither is the connection of db:seed, in the middle of its transaction', async () => {
    await startPool();
    const { seedDemoUser } = await import('../db/seedDemoUser.js');
    proxy.state.silentAt = 'INSERT INTO readings';

    await expect(seedDemoUser('2026-10-15')).rejects.toThrow('Query read timeout');

    expect(slowPool.totalCount).toBe(0);
  });

  test('db:setup waits longer than a request for a slow database', async () => {
    await startPool();
    const { createTables } = await import('../db/createTables.js');
    await slowPool.query('SELECT 1');
    proxy.state.delay = LIMIT * 1.5;

    await expect(createTables()).resolves.toBeUndefined();
    await expect(slowPool.query('SELECT 1')).rejects.toThrow('Query read timeout');
  });

  test('a transaction fails after one wait, and leaves nothing open', async () => {
    await startPool();
    const start = performance.now();

    const work = inTransaction(async (client) => {
      proxy.state.isSilent = true;
      await client.query('SELECT 1');
    });

    await expect(work).rejects.toThrow('Query read timeout');
    expect(performance.now() - start).toBeLessThan(LIMIT * 1.8);
    expect(slowPool.totalCount).toBe(0);
  });
});
