import { pool } from '../src/db.js';
import { createTables } from './createTables.js';

try {
  await createTables();
  process.stdout.write('Tables are ready.\n');
} finally {
  await pool.end();
}
