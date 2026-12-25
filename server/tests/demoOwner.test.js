import { expect, test } from 'vitest';
import { chooseDemoDatabase } from '../db/demoDatabase.js';

const MINE = 'postgresql://sweety:secret@localhost:5432/sweety';

test('takes the database of the app with "_demo" added, or the one that is named', () => {
  expect(chooseDemoDatabase({ DATABASE_URL: MINE })).toBe(`${MINE}_demo`);
  const other = 'postgresql://sweety@127.0.0.1:5433/other_demo';
  expect(chooseDemoDatabase({ DATABASE_URL: MINE, DEMO_DATABASE_URL: other })).toBe(other);
});

test.each([
  ['the database of the app itself', { DEMO_DATABASE_URL: MINE }],
  ['one on another computer', { DEMO_DATABASE_URL: 'postgresql://a:b@db.example.com/x_demo' }],
  ['production', { DATABASE_URL: MINE, NODE_ENV: 'production' }],
  ['nothing at all', {}],
])('refuses %s', (what, env) => {
  expect(() => chooseDemoDatabase(env)).toThrow('ends in "_demo"');
});
