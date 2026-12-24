import { vi } from 'vitest';

// The only fake of these tests: the network. answer(path, options) returns what the server says,
// as reply() makes it, or a promise of it.
export function fakeFetch(answer) {
  const fetch = vi.fn(async (path, options) => answer(path, options));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

export function reply(status, body) {
  return new Response(status === 204 ? null : JSON.stringify(body), { status });
}

export function refusal(status, message, field = null) {
  return reply(status, { error: { field, message } });
}

// An answer that the test sends later, with send().
export function holdAnswer() {
  let send;
  const answer = new Promise((resolve) => {
    send = resolve;
  });
  return { answer, send };
}

// What the client sent with the nth request.
export function sentBody(fetch, call = 0) {
  return JSON.parse(fetch.mock.calls[call][1].body);
}
