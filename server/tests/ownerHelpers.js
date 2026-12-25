import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { createOwner, findOwner } from '../src/services/ownerAccount.js';
import { makeRecoveryCodes } from '../src/utils/recoveryCodes.js';
import { getStep, makeCode } from '../src/utils/totp.js';

export const OWNER = { email: 'owner@example.com', password: 'a long owner password' };

export async function makeOwner() {
  const secondStep = { key: randomBytes(20), step: 0, recoveryCodes: makeRecoveryCodes() };
  await createOwner({ ...OWNER, name: 'Owner', secondStep });
  return { ...(await findOwner()), ...secondStep };
}

export const codeNow = (owner, stepsFromNow = 0) => makeCode(owner.key, getStep() + stepsFromNow);

// A real code works once, and the tests open the console many times within 30 seconds.
export const forgetUsedCodes = () => pool.query('UPDATE owner_login SET last_step = 0');

// The owner's diary login, without the second step.
export async function logInOwner() {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send(OWNER);
  return agent;
}

// The owner with the console open. The agent keeps both cookies.
export async function openConsole(owner) {
  await forgetUsedCodes();
  const agent = await logInOwner();
  const response = await agent
    .post('/api/admin/login')
    .send({ password: OWNER.password, code: codeNow(owner) });
  if (response.status !== 200) throw new Error(`The console did not open: ${response.status}`);
  return agent;
}

// The cookies of an answer, as a browser would send them back.
export function cookiesOf(response) {
  return (response.headers['set-cookie'] ?? []).map((cookie) => cookie.split(';')[0]).join('; ');
}
