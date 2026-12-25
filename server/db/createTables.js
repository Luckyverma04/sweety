import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';

const schemaFile = new URL('./schema.sql', import.meta.url);

// The whole schema is one query. On a slow database, or while another program holds a table, it can
// need longer than the query of a request.
const SETUP_LIMIT = 5 * 60_000;

export async function createTables() {
  const schema = await readFile(schemaFile, 'utf8');
  await pool.query({ text: schema, query_timeout: SETUP_LIMIT });
}
