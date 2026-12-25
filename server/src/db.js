import { Pool, types } from 'pg';
import { config } from './config.js';

const DATE_TYPE = 1082;

// The error code when a row breaks a UNIQUE rule.
export const UNIQUE_VIOLATION = '23505';
// The error code when two transactions wait for each other, and PostgreSQL ends one of them.
export const DEADLOCK = '40P01';

// Keep DATE as 'YYYY-MM-DD' text. A JavaScript Date could move it to another day.
types.setTypeParser(DATE_TYPE, (value) => value);

export const pool = new Pool({
  connectionString: config.databaseUrl,
  // Opening a connection costs several round trips, so keep an unused one for a minute, not 10
  // seconds. A hosted database such as Neon sleeps after 5 minutes, long after that.
  idleTimeoutMillis: 60_000,
  // Without a limit, a database that does not answer leaves the request open for ever. 8 seconds is
  // less than the client's 10, so the person still gets the server's answer.
  connectionTimeoutMillis: 8_000,
  // The same for a connection that is open already and then goes silent. The pool throws that
  // connection away.
  query_timeout: 8_000,
});

// Without this listener, a PostgreSQL restart would crash the server.
pool.on('error', (error) => {
  console.error('Lost a database connection:', error.message);
});

// Runs the statements of `work` together: all of them happen, or none.
export async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    client.release();
    return result;
  } catch (error) {
    // No ROLLBACK: a database that has stopped answering would make the person wait a second time.
    // With the error, the pool closes the connection, and PostgreSQL undoes the transaction.
    client.release(error);
    throw error;
  }
}
