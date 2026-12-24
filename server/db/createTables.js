import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';

const schemaFile = new URL('./schema.sql', import.meta.url);

export async function createTables() {
  const schema = await readFile(schemaFile, 'utf8');
  await pool.query(schema);
}
