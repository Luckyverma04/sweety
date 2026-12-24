import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';

afterEach(() => {
  vi.restoreAllMocks();
});

test('an unknown address gives 404', async () => {
  const response = await request(app).get('/api/nothing');

  expect(response.status).toBe(404);
  expect(response.body).toEqual({
    error: { field: null, message: 'This address does not exist.' },
  });
});

test.each(['{"name":', 'null', '5'])('the JSON body %s gives 400', async (body) => {
  const response = await request(app)
    .post('/api/auth/register')
    .set('Content-Type', 'application/json')
    .send(body);

  expect(response.status).toBe(400);
  expect(response.body).toEqual({
    error: { field: null, message: 'The request could not be read. Please send valid JSON.' },
  });
});

test('an unexpected error gives 500 and hides the details', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('secret detail'));

  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: 'a@example.com', password: 'long-enough' });

  expect(response.status).toBe(500);
  expect(response.body).toEqual({
    error: { field: null, message: 'Something went wrong. Please try again.' },
  });
  // Text only: a PostgreSQL error object can hold a password hash.
  expect(log).toHaveBeenCalledExactlyOnceWith(expect.any(String));
});
