import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';

// The lowest cost bcrypt allows: the real cost of 10 would make every API test slow.
const TEST_BCRYPT_COST = 4;

// Returns an agent, which keeps the login cookie like a browser.
export async function logInAs(name) {
  const user = { name, email: `${name}@example.com`, password: 'long-enough' };
  const passwordHash = await bcrypt.hash(user.password, TEST_BCRYPT_COST);
  await pool.query('INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)', [
    user.name,
    user.email,
    passwordHash,
  ]);
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send(user);
  return agent;
}
