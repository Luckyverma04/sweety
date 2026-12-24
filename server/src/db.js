import { Pool, types } from 'pg';
import { config } from './config.js';

const DATE_TYPE = 1082;

// The error code when a row breaks a UNIQUE rule.
export const UNIQUE_VIOLATION = '23505';

// Keep DATE as 'YYYY-MM-DD' text. A JavaScript Date could move it to another day.
types.setTypeParser(DATE_TYPE, (value) => value);

export const pool = new Pool({ connectionString: config.databaseUrl });

// Without this listener, a PostgreSQL restart would crash the server.
pool.on('error', (error) => {
  console.error('Lost a database connection:', error.message);
});
