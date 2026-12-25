import { execFile } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { chooseDemoDatabase } from '../db/demoDatabase.js';
import { config } from '../src/config.js';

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

// Runs the real command. The database it names does not exist, so nothing can be emptied.
function runDemo(port) {
  const address = new URL(config.databaseUrl);
  address.pathname = '/sweety_not_there_demo';
  const file = fileURLToPath(new URL('../db/demoOwner.js', import.meta.url));
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    DEMO_DATABASE_URL: address.href,
    JWT_SECRET: 'x'.repeat(32),
    PORT: String(port),
  };
  return new Promise((resolve) => {
    execFile(process.execPath, [file], { env }, (error, output, errors) =>
      resolve({ code: error?.code, output, errors: errors.trim() })
    );
  });
}

const listen = () =>
  new Promise((resolve) => {
    const server = createServer().listen(0, () => resolve(server));
  });

test('says in one sentence that the port is in use, before it touches a database', async () => {
  const server = await listen();
  const { port } = server.address();

  const { code, output, errors } = await runDemo(port);
  server.close();

  expect(code).toBe(1);
  expect(output).toBe('');
  expect(errors).toBe(
    `Port ${port} is in use: stop "npm run dev" in server, then run this again.`
  );
});

test('says in one sentence that its database is missing', async () => {
  const server = await listen();
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));

  const { code, errors } = await runDemo(port);

  expect(code).toBe(1);
  expect(errors).toBe(
    'The database "sweety_not_there_demo" does not exist: create it first, as the README says.'
  );
});
