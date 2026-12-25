import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import { setSharingUsage } from '../src/api.js';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { notePage, watchErrors } from '../src/usageEvents.js';
import { fakeFetch, reply } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };

function fakeServer(usage, events = () => reply(204)) {
  return fakeFetch((path, options) => {
    if (path === '/api/auth/me') {
      return reply(200, { user: ANN, today: '2026-12-25', hour: 10, ...(usage && { usage }) });
    }
    if (path === '/api/events') return events();
    if (path.startsWith('/api/reports')) {
      const day = '2026-12-25';
      return reply(200, { report: { from: day, to: day, count: 0, readings: [] } });
    }
    return options.method === 'GET' ? reply(200, { readings: [] }) : reply(204);
  });
}

function visit(path, usage, events) {
  const fetch = fakeServer(usage, events);
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return { user: userEvent.setup(), fetch };
}

const events = (fetch) =>
  fetch.mock.calls
    .filter(([path]) => path === '/api/events')
    .map(([, options]) => JSON.parse(options.body));
const views = (fetch) =>
  events(fetch)
    .filter((event) => event.name === 'page_viewed')
    .map((event) => event.detail);
const goTo = (user, name) => user.click(screen.getAllByRole('link', { name })[0]);

test.each([['ask'], ['off'], [undefined]])('with usage %s nothing is sent', async (usage) => {
  const { user, fetch } = visit('/dashboard', usage);

  await screen.findByRole('button', { name: /Account of/ });
  await goTo(user, 'Readings');

  expect(events(fetch)).toEqual([]);
});

test('after a yes each page is told once, by its name and never by its address', async () => {
  const { user, fetch } = visit('/readings?date=2026-07-25', 'on');

  await screen.findByRole('button', { name: /Account of/ });
  await user.click(screen.getByRole('button', { name: 'Previous day' }));
  await goTo(user, 'Reports');

  await waitFor(() => expect(views(fetch)).toEqual(['readings', 'report_daily']));
  const sent = events(fetch);
  expect(sent.filter((event) => event.name === 'app_opened')).toHaveLength(1);
  expect(sent.every((event) => Object.keys(event).join() === 'name,detail')).toBe(true);
  expect(JSON.stringify(sent)).not.toMatch(/\d|\//);
});

test.each([401, 409, 500])('an answer %i to an event changes nothing on the page', async (status) => {
  const answer = () => reply(status, { error: { field: null, message: 'No.' } });
  const { user } = visit('/dashboard', 'on', answer);

  await screen.findByRole('button', { name: /Account of/ });
  await goTo(user, 'Readings');

  expect(await screen.findByRole('heading', { level: 1, name: 'Readings' })).toBeVisible();
});

test('a server that cannot be reached breaks nothing', async () => {
  const { user } = visit('/dashboard', 'on', () => Promise.reject(new TypeError('offline')));

  await screen.findByRole('button', { name: /Account of/ });
  await goTo(user, 'Readings');

  expect(await screen.findByRole('heading', { level: 1, name: 'Readings' })).toBeVisible();
});

test('after a no on the privacy page nothing more is sent', async () => {
  const { user, fetch } = visit('/privacy', 'on');

  await user.click(await screen.findByRole('button', { name: 'No' }));
  await screen.findByText(/You said no/);
  const before = events(fetch).length;
  await goTo(user, 'Readings');

  expect(events(fetch)).toHaveLength(before);
});

test('an error is told by its kind only, and each kind once', () => {
  const fetch = fakeServer('on');
  const target = new EventTarget();
  watchErrors(target);
  setSharingUsage(true);
  const happen = (error) =>
    target.dispatchEvent(Object.assign(new Event('error'), { error }));

  happen(new TypeError('cannot read 120 of secret'));
  happen(new TypeError('again'));
  happen(new URIError('other kind'));
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'a text' }));

  expect(events(fetch)).toEqual([
    { name: 'page_error', detail: 'type_error' },
    { name: 'page_error', detail: 'other' },
  ]);
  setSharingUsage(false);
});

test('a page that is not in the list is not told', () => {
  const fetch = fakeServer('on');
  setSharingUsage(true);

  notePage('/owner/users/7');

  expect(events(fetch)).toEqual([]);
  setSharingUsage(false);
});
