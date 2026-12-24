import request from 'supertest';
import { expect, test } from 'vitest';
import { app } from '../src/app.js';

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
