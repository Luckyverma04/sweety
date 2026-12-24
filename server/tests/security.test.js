import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';
import { logInAs } from './helpers.js';

const OTHER_SITE = { error: { field: null, message: 'This request came from another website.' } };

test.each(['/api/health', '/api/auth/me', '/api/nothing'])(
  '%s is never kept in a cache, and has the security headers',
  async (path) => {
    const { headers } = await request(app).get(path);

    expect(headers).toMatchObject({
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      'content-security-policy': expect.stringContaining("default-src 'self'"),
    });
    expect(headers).not.toHaveProperty('x-powered-by');
  }
);

test.each([
  ['a page on another site', { 'Sec-Fetch-Site': 'cross-site' }],
  ['a page on another port or subdomain', { 'Sec-Fetch-Site': 'same-site' }],
  ['a page on another site, in an old browser,', { Origin: 'https://example.com' }],
  ['a page in a sandbox', { Origin: 'null' }],
])('%s can change nothing', async (name, headers) => {
  const user = await logInAs('test');

  for (const response of [
    await user.post('/api/auth/logout').set(headers),
    await user.post('/api/readings').set(headers).send({}),
    await user.put('/api/readings/1').set(headers).send({}),
    await user.delete('/api/readings/1').set(headers),
  ]) {
    expect(response.status).toBe(403);
    expect(response.body).toEqual(OTHER_SITE);
  }
  expect((await user.get('/api/auth/me')).status).toBe(200);
});

test.each([
  ['the app itself', { 'Sec-Fetch-Site': 'same-origin', Origin: 'https://sweety.example.com' }],
  ['the app itself in an old browser', { Origin: 'https://sweety.example.com' }],
  ['a program such as curl', {}],
])('%s can log out', async (name, headers) => {
  const user = await logInAs('test');

  const response = await user.post('/api/auth/logout').set({ Host: 'sweety.example.com', ...headers });

  expect(response.status).toBe(204);
});

test('a link on another site can still open an address', async () => {
  const response = await request(app).get('/api/health').set('Sec-Fetch-Site', 'cross-site');

  expect(response.status).toBe(200);
});
