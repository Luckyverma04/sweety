import { expect, test } from 'vitest';
import { fillWithInventedData } from '../db/demoData.js';
import { pool } from '../src/db.js';

test('invents nothing for an old yes that was not counted then', async () => {
  await fillWithInventedData(pool);

  const { rows } = await pool.query(
    `SELECT DISTINCT u.usage_version AS version, coalesce(e.detail, e.name) AS word
     FROM events e JOIN users u ON u.id = e.user_id
     WHERE u.shares_usage AND e.kind = 'usage'`
  );
  const words = (version) => rows.filter((row) => row.version === version).map((row) => row.word);
  const added = ['reading_form_opened', 'reading_form_closed', 'dark', 'settings'];
  expect(words(2)).toEqual(expect.arrayContaining(added));
  expect(words(null)).toContain('dashboard');
  for (const word of added) expect(words(null)).not.toContain(word);
});
