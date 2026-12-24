import { describe, expect, test, vi } from 'vitest';
import { ACCOUNT_CHANGED, api, LOGIN_NEEDED, setAccountId } from '../src/api.js';
import { fakeFetch, refusal, reply } from './fakeFetch.js';

function listen(name) {
  const listener = vi.fn();
  window.addEventListener(name, listener);
  return listener;
}

test('names the account of the page with every request, once it is known', async () => {
  const fetch = fakeFetch(() => reply(200, { readings: [] }));

  await api('/api/readings');
  setAccountId(7);
  await api('/api/readings');

  expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('X-Account-Id');
  expect(fetch.mock.calls[1][1].headers).toHaveProperty('X-Account-Id', 7);
});

test('gives null for an answer without a body', async () => {
  fakeFetch(() => reply(204));

  await expect(api('/api/readings/1', { method: 'DELETE' })).resolves.toBeNull();
});

test('keeps the message, the field and the status of a refusal', async () => {
  fakeFetch(() => refusal(400, 'Please enter a glucose value.', 'value'));

  await expect(api('/api/readings', { method: 'POST', body: {} })).rejects.toMatchObject({
    message: 'Please enter a glucose value.',
    field: 'value',
    status: 400,
  });
});

describe('events for the rest of the app', () => {
  test('a 401 says that a login is needed', async () => {
    const loginNeeded = listen(LOGIN_NEEDED);
    fakeFetch(() => refusal(401, 'Please log in to continue.'));

    await expect(api('/api/readings')).rejects.toMatchObject({ status: 401 });
    expect(loginNeeded).toHaveBeenCalledOnce();
  });

  test('a 409 without a field says that the account has changed', async () => {
    const accountChanged = listen(ACCOUNT_CHANGED);
    fakeFetch(() => refusal(409, 'Another account is logged in now. Please reload the page.'));

    await expect(api('/api/readings')).rejects.toMatchObject({ status: 409 });
    expect(accountChanged).toHaveBeenCalledOnce();
  });

  test('a 409 with a field is an ordinary error of a form', async () => {
    const accountChanged = listen(ACCOUNT_CHANGED);
    fakeFetch(() => refusal(409, 'You already have an After lunch reading for this date.', 'slot'));

    await expect(api('/api/readings')).rejects.toMatchObject({ field: 'slot' });
    expect(accountChanged).not.toHaveBeenCalled();
  });
});

describe('no usable answer', () => {
  const UNREACHABLE = 'Cannot reach the server. Please try again in a moment.';

  test('a request that does not arrive', async () => {
    fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    await expect(api('/api/readings')).rejects.toMatchObject({
      message: UNREACHABLE,
      field: null,
      status: 0,
    });
  });

  test('an answer that is not JSON, as a proxy sends when the server is down', async () => {
    fakeFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));

    await expect(api('/api/readings')).rejects.toMatchObject({ message: UNREACHABLE, status: 0 });
  });

  test('gives up after 10 seconds, says so, and does not send again', async () => {
    // The time limit of the browser, ended by the test instead of by the clock.
    const limit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
    const fetch = fakeFetch(
      (path, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
        })
    );

    const request = api('/api/readings', { method: 'POST', body: {} });
    limit.abort(new DOMException('The operation timed out.', 'TimeoutError'));

    await expect(request).rejects.toMatchObject({
      message: 'The server took too long to answer. Please try again.',
      status: 0,
    });
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(fetch).toHaveBeenCalledOnce();
  });
});
