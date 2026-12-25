import { createServer } from 'node:http';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { logEmailError, sendEmail } from '../src/emails/sendEmail.js';

const EMAIL = { subject: 'Hello', html: '<p>Hello</p>', text: 'Hello' };
const ADDRESS = 'test@example.com';

let server;
let requests;
let answer;

// A real server on this computer, so that fetch itself is tested too: its time limit and redirects.
beforeEach(async () => {
  requests = [];
  answer = (response) => response.writeHead(201).end('{"messageId":"<1@example.com>"}');
  server = createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    requests.push({ path: request.url, method: request.method, key: request.headers['api-key'], body });
    answer(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const realFetch = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn((url, options) => realFetch(`http://127.0.0.1:${server.address().port}/`, options))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  server.closeAllConnections();
  server.close();
});

const failure = () => sendEmail(ADDRESS, EMAIL).then(() => null, (error) => error);

test('sends what Brevo asks for, with the key in the header only', async () => {
  await sendEmail(ADDRESS, EMAIL);

  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    'https://api.brevo.com/v3/smtp/email',
    expect.anything()
  );
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ method: 'POST', key: 'test-key' });
  expect(requests[0].body).not.toContain('test-key');
  expect(JSON.parse(requests[0].body)).toEqual({
    sender: { email: 'sweety@example.com', name: 'Sweety' },
    to: [{ email: ADDRESS }],
    subject: 'Hello',
    htmlContent: '<p>Hello</p>',
    textContent: 'Hello',
  });
});

test.each([
  [401, 'unauthorized'],
  [400, 'invalid_parameter'],
  [429, 'too_many_requests'],
  [500, 'internal_server_error'],
])('after %i the error holds only the short code %s, and there is no second try', async (status, code) => {
  const message = `test-key ${ADDRESS}`;
  answer = (response) => response.writeHead(status).end(JSON.stringify({ code, message }));

  const error = await failure();

  expect(error.message).toBe(`Brevo answered ${status} ${code}`);
  expect(requests).toHaveLength(1);
});

test('an error answer that is not JSON is an error too', async () => {
  answer = (response) => response.writeHead(502).end('<html>Bad gateway</html>');

  expect((await failure()).message).toBe('Brevo answered 502 without a code');
});

test('does not follow a redirect, which would get the key', async () => {
  answer = (response) => response.writeHead(307, { Location: '/elsewhere' }).end();

  expect(await failure()).toBeInstanceOf(Error);
  expect(requests.map(({ path }) => path)).toEqual(['/']);
});

test('gives up after 8 seconds', async () => {
  const limit = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());

  expect(await failure()).toBeInstanceOf(Error);
  expect(limit).toHaveBeenCalledExactlyOnceWith(8000);
});

test('the log says why Brevo cannot be reached', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const error = new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } });

  logEmailError(error);

  expect(log).toHaveBeenCalledExactlyOnceWith('An email was not sent:', 'fetch failed', 'ECONNREFUSED');
});
