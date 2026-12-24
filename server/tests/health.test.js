import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';

test('GET /api/health says the server is running', async () => {
  const response = await request(app).get('/api/health');

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ ok: true });
});
