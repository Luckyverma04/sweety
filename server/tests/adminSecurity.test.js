import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';
import { flush } from '../src/services/record.js';
import { logInAs } from './helpers.js';
import { makeOwner, openConsole, OWNER } from './ownerHelpers.js';

const fail = (email) => request(app).post('/api/auth/login').send({ email, password: 'no' });

test('counts failed logins by day, and names the accounts that were tried', async () => {
  const owner = await makeOwner();
  await logInAs('ann');
  for (const email of ['ann@example.com', 'ann@example.com', OWNER.email, 'who@example.com']) {
    await fail(email);
  }
  await flush();
  const room = await openConsole(owner);

  const { body } = await room.get('/api/admin/security?days=7');

  expect(body.perDay).toHaveLength(7);
  expect(body.perDay.at(-1)).toMatchObject({ failedLogins: 4, refusedCodes: 0, limits: 0 });
  expect(body.accounts.map((row) => [row.name, row.failed, row.isOwner])).toEqual([
    ['ann', 2, false],
    ['Owner', 1, true],
  ]);
  expect(JSON.stringify(body)).not.toContain('@');
});
