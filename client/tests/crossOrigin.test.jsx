import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { build } from 'vite';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { addApiToPolicy, readApiOrigin, toMetaPolicy } from '../apiOrigin.js';
import { fakeFetch, refusal, reply } from './fakeFetch.js';

// The client hosted apart from the API, so built with VITE_API_URL.
const API = 'https://api.example.com';
const BLOCKED = /Your browser blocked the login cookie of this site/;

// api.js reads the address once, so every test loads it again with its own.
async function load(path, apiUrl = API) {
  vi.stubEnv('VITE_API_URL', apiUrl);
  vi.resetModules();
  return import(path);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test.each([
  ['', '/api/readings', undefined],
  [API, `${API}/api/readings`, 'include'],
  [`${API}/`, `${API}/api/readings`, 'include'],
])('with VITE_API_URL "%s" a request goes to %s', async (apiUrl, address, credentials) => {
  const { api } = await load('../src/api.js', apiUrl);
  const fetch = fakeFetch(() => reply(200, {}));

  await api('/api/readings');

  expect(fetch.mock.calls[0][0]).toBe(address);
  expect(fetch.mock.calls[0][1].credentials).toBe(credentials);
});

test('an event goes to the same address, with the cookie', async () => {
  const { sendEvent, setSharingUsage } = await load('../src/api.js');
  const fetch = fakeFetch(() => reply(204));
  setSharingUsage(true);

  sendEvent('app_opened');

  expect(fetch.mock.calls[0][0]).toBe(`${API}/api/events`);
  expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: 'include', keepalive: true });
});

test('from another address, Content-Type is only sent with a body', async () => {
  const { api } = await load('../src/api.js');
  const fetch = fakeFetch(() => reply(204));

  await api('/api/auth/logout', { method: 'POST' });
  await api('/api/readings', { method: 'POST', body: {} });

  expect(fetch.mock.calls[0][1].headers).toEqual({});
  expect(fetch.mock.calls[1][1].headers).toEqual({ 'Content-Type': 'application/json' });
});

// A sleeping server, or the error page of its host, has no CORS headers: fetch only says that it
// failed.
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'));

test('the first question of a visit goes on trying while nothing can be read', async () => {
  vi.useFakeTimers();
  const { getFirstProfile } = await load('../src/api.js');
  let tries = 0;
  const fetch = fakeFetch(() => (++tries < 3 ? noAnswer() : reply(200, { user: { id: 1 } })));

  const profile = getFirstProfile();
  await vi.advanceTimersByTimeAsync(5_000);

  await expect(profile).resolves.toEqual({ user: { id: 1 } });
  expect(fetch).toHaveBeenCalledTimes(3);
});

test('a request that changes something is still sent only once', async () => {
  const { api } = await load('../src/api.js');
  const fetch = fakeFetch(noAnswer);

  await expect(api('/api/readings', { method: 'POST', body: {} })).rejects.toThrow('Cannot reach');
  expect(fetch).toHaveBeenCalledOnce();
});

describe('a browser that keeps the login cookie out', () => {
  // The login succeeds, and the next question arrives without a cookie.
  const answer = (path) => {
    if (path.endsWith('/api/auth/login')) return reply(200, { user: { id: 1 } });
    return refusal(401, 'Please log in to continue.');
  };

  async function logInOnPage(apiUrl) {
    vi.stubEnv('VITE_API_URL', apiUrl);
    vi.resetModules();
    const { default: App } = await import('../src/App.jsx');
    const { AuthProvider } = await import('../src/context/AuthContext.jsx');
    const { MemoryRouter } = await import('react-router-dom');
    const fetch = fakeFetch(answer);
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    );
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'ann@example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    return fetch;
  }

  test('is told so on the Login page, without one request more', async () => {
    const fetch = await logInOnPage(API);

    expect(await screen.findByText(BLOCKED)).toBeInTheDocument();
    // Who is logged in, the login, and who is logged in again.
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test('is not guessed when the API is behind the same address', async () => {
    await logInOnPage('');

    expect(await screen.findByText('Please log in to continue.')).toBeInTheDocument();
    expect(screen.queryByText(BLOCKED)).not.toBeInTheDocument();
  });

  test('says the same about the cookie of the console', async () => {
    const { confirmOwnerCookie } = await load('../src/api.js');
    fakeFetch(() => refusal(403, 'Please confirm that it is you.', 'login'));

    await expect(confirmOwnerCookie()).rejects.toThrow(BLOCKED);
  });

  test('is not blamed when the question after a login only takes too long', async () => {
    const { confirmLogin } = await load('../src/api.js');
    fakeFetch(() => Promise.reject(new DOMException('slow', 'TimeoutError')));

    await expect(confirmLogin('/api/auth/me')).rejects.toThrow(
      'The server took too long to answer.'
    );
  });

  test('keeps the console closed, and says why', async () => {
    const { default: OwnerLogin } = await load('../src/owner/OwnerLogin.jsx');
    const { MemoryRouter } = await import('react-router-dom');
    // The password and the code are right, and the next question arrives without the cookie.
    fakeFetch((path) =>
      path.endsWith('/api/admin/login')
        ? reply(200, {})
        : refusal(403, 'Please confirm that it is you.', 'login')
    );
    const onOpen = vi.fn();
    render(
      <MemoryRouter>
        <OwnerLogin onOpen={onOpen} />
      </MemoryRouter>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Open the Control Center' }));

    expect(await screen.findByText(BLOCKED)).toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
  });

  test('asks nothing about the console behind the same address', async () => {
    const { confirmOwnerCookie } = await load('../src/api.js', '');
    const fetch = fakeFetch(() => reply(200, {}));

    await confirmOwnerCookie();

    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('the build', () => {
  test.each([
    ['', ''],
    [API, API],
    [`${API}/`, API],
    ['http://localhost:4000', 'http://localhost:4000'],
    ['http://127.0.0.1:4000', 'http://127.0.0.1:4000'],
  ])('takes "%s"', (value, origin) => {
    expect(readApiOrigin(value)).toBe(origin);
  });

  test.each([
    'api.example.com',
    'https:api.example.com',
    'https:/api.example.com',
    'http://api.example.com',
    `${API}/api`,
    `${API}?x=1`,
    'https://*.example.com',
    'https://user@api.example.com',
    '/api',
  ])('refuses %s', (value) => {
    expect(() => readApiOrigin(value)).toThrow('VITE_API_URL must be');
  });

  test('adds only the API to what the page may connect to', () => {
    const policy = "default-src 'none'; connect-src 'self' https://old.example.com; base-uri 'none'; frame-ancestors 'none'";

    expect(toMetaPolicy(addApiToPolicy(policy, API))).toBe(
      `default-src 'none'; connect-src 'self' ${API}; base-uri 'none'`
    );
  });

  async function buildApp(apiUrl) {
    vi.stubEnv('VITE_API_URL', apiUrl);
    // Vitest says that this is a test. A build that is hosted is made for production.
    vi.stubEnv('NODE_ENV', 'production');
    const { output } = await build({ logLevel: 'silent', build: { write: false } });
    return output;
  }

  const buildPage = async (apiUrl) =>
    (await buildApp(apiUrl)).find((file) => file.fileName === 'index.html').source;

  test('puts the checked origin into the app, not the text as it was typed', async () => {
    const output = await buildApp(' HTTPS://API.Example.com:443/ ');

    const code = output.map((file) => file.code ?? '').join('');
    expect(code).toContain(API);
    expect(code).not.toContain('API.Example.com');
  }, 30_000);

  test('writes the policy into the page, for a host that sends no headers', async () => {
    const page = await buildPage(API);

    const [, written] = page.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/);
    const policy = written.replaceAll('&#39;', "'");
    expect(policy).toContain(`connect-src 'self' ${API};`);
    expect(policy).toContain("script-src 'self';");
    expect(policy).not.toContain('frame-ancestors');
    // Before anything that it has to watch.
    expect(page.indexOf('Content-Security-Policy')).toBeLessThan(page.indexOf('<script'));
  }, 30_000);

  test('leaves the page as it is without VITE_API_URL', async () => {
    expect(await buildPage('')).not.toContain('Content-Security-Policy');
  }, 30_000);

  test('stops when the address is wrong', async () => {
    await expect(buildPage('http://api.example.com')).rejects.toThrow('VITE_API_URL must be');
  }, 30_000);
});
