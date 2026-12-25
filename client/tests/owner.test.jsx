import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
// The app loads the console only when it is opened. Loaded here once, so that the first test does
// not wait for all its files within its own second.
import '../src/owner/OwnerApp.jsx';
import { fakeFetch, refusal, reply, sentBody } from './fakeFetch.js';

const OWNER = { id: 1, name: 'Owner', email: 'owner@example.com', isOwner: true };
const LOCKED = () => refusal(403, 'Please confirm that it is you.', 'login');
const session = () =>
  reply(200, {
    confirmedUntil: new Date(Date.now() + 600_000).toISOString(),
    timeZone: 'Asia/Kolkata',
  });

// Opens the app at an address. answer(path, options) speaks for the console's addresses.
function visit(path, answer, user = OWNER) {
  const fetch = fakeFetch((address, options) =>
    address === '/api/auth/me'
      ? reply(200, { user, today: '2026-12-25', hour: 10 })
      : answer(address, options)
  );
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return { user: userEvent.setup(), fetch };
}

test('for anyone else the console is a page that does not exist, and asks nothing', async () => {
  const { fetch } = visit('/owner', () => reply(200, {}), { ...OWNER, isOwner: undefined });

  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible();
  expect(fetch.mock.calls.filter(([path]) => path.startsWith('/api/admin'))).toEqual([]);
});

test('asks for the password and a code, and handles a wrong one and too many', async () => {
  const answers = [
    LOCKED(),
    refusal(400, 'The password or the code is wrong.'),
    refusal(429, 'Too many attempts. Please try again in a few minutes.'),
    session(),
  ];
  const { user, fetch } = visit('/owner/nothing', () => answers.shift());

  await user.type(await screen.findByLabelText('Password', { selector: 'input' }), 'secret');
  await user.type(screen.getByLabelText('Code from your phone'), '123456');
  const open = screen.getByRole('button', { name: 'Open the Control Center' });
  await user.click(open);
  expect(await screen.findByRole('alert')).toHaveTextContent('The password or the code is wrong.');

  await user.click(open);
  expect(await screen.findByText(/Too many attempts/)).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Use a recovery code' }));
  await user.type(screen.getByLabelText('Recovery code'), 'ABCD EFGH');
  await user.click(open);

  expect(await screen.findByRole('navigation', { name: 'Control Center' })).toBeInTheDocument();
  expect(sentBody(fetch, 4)).toEqual({ password: 'secret', code: 'ABCD EFGH' });
});

test('"Lock" puts the login over the page, and nothing behind it can be reached', async () => {
  const { user, fetch } = visit('/owner/nothing', (path) =>
    path === '/api/admin/logout' ? reply(204) : session()
  );

  await user.click(await screen.findByRole('button', { name: 'Lock' }));

  const dialog = await screen.findByRole('dialog', { name: 'Confirm that it is you' });
  await user.keyboard('{Escape}');
  expect(dialog).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Control Center' })).not.toBeInTheDocument();

  await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'secret');
  await user.type(within(dialog).getByLabelText('Code from your phone'), '123456');
  await user.click(within(dialog).getByRole('button', { name: 'Open the Control Center' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(fetch.mock.calls.map(([path]) => path)).toContain('/api/admin/logout');
});

test('the menu of the owner has the way to the console', async () => {
  const { user } = visit('/dashboard', () => reply(200, { readings: [] }));

  await user.click(await screen.findByRole('button', { name: /Account of/ }));

  expect(screen.getByRole('menuitem', { name: 'Control Center' })).toHaveAttribute('href', '/owner');
});

const PERSON = {
  id: 7,
  name: 'Asha Rao',
  email: 'as•••@example.com',
  createdAt: '2026-12-01T10:00:00.000Z',
  lastActiveAt: null,
  status: 'active',
};
const STALE = () =>
  reply(200, { confirmedUntil: '2000-01-01T00:00:00.000Z', timeZone: 'Asia/Kolkata' });

// The person's page. posts answers the requests that change something, in order.
function visitPerson(first, posts) {
  const person = { ...PERSON };
  return visit('/owner/users/7', (path, options) => {
    if (path === '/api/admin/session') return first();
    if (options.method === 'POST') return posts.shift()(person);
    if (path === '/api/admin/users/7') return reply(200, { user: { ...person } });
    if (path.startsWith('/api/admin/events')) return reply(200, { events: [], hasMore: false });
    return reply(200, { sessions: [], hasMore: false });
  });
}

const disabled = (person) => {
  person.status = 'disabled';
  return reply(204);
};
const posted = (fetch) =>
  fetch.mock.calls.filter(([, options]) => options.method === 'POST').map(([path]) => path);

async function openDisable(user) {
  await user.click(await screen.findByRole('button', { name: 'Disable account' }));
  return screen.findByRole('alertdialog', { name: 'Disable the account of Asha Rao?' });
}

test('disabling asks first, and Cancel sends nothing', async () => {
  const { user, fetch } = visitPerson(session, [disabled]);

  let dialog = await openDisable(user);
  expect(within(dialog).queryByLabelText('Code from your phone')).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(posted(fetch)).toEqual([]);

  dialog = await openDisable(user);
  await user.click(within(dialog).getByRole('button', { name: 'Disable account' }));

  expect(await screen.findByRole('button', { name: 'Enable account' })).toBeVisible();
  expect(posted(fetch)).toEqual(['/api/admin/users/7/disable']);
});

test('with an old code the dialog asks for a new one and sends it first', async () => {
  const confirmed = () =>
    reply(200, { confirmedUntil: new Date(Date.now() + 600_000).toISOString() });
  const wrong = () => refusal(400, 'That code is wrong or was used already.');
  const { user, fetch } = visitPerson(STALE, [wrong, confirmed, disabled]);

  const dialog = await openDisable(user);
  const code = within(dialog).getByLabelText('Code from your phone');
  await user.type(code, '000000');
  await user.click(within(dialog).getByRole('button', { name: 'Disable account' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('That code is wrong');
  await user.click(within(dialog).getByRole('button', { name: 'Disable account' }));

  expect(await screen.findByRole('button', { name: 'Enable account' })).toBeVisible();
  expect(posted(fetch)).toEqual([
    '/api/admin/confirm',
    '/api/admin/confirm',
    '/api/admin/users/7/disable',
  ]);
});

test('when the server wants a new code, the dialog asks and sends nothing by itself', async () => {
  const old = () => refusal(403, 'Please enter a new code.', 'code');
  const { user, fetch } = visitPerson(session, [old]);

  const dialog = await openDisable(user);
  await user.click(within(dialog).getByRole('button', { name: 'Disable account' }));

  expect(await within(dialog).findByLabelText('Code from your phone')).toBeVisible();
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Please enter a new code.');
  expect(posted(fetch)).toEqual(['/api/admin/users/7/disable']);
});

test('a lock during work opens the login over the page, and the search stays', async () => {
  let isLocked = false;
  const { user } = visit('/owner/users?search=asha', (path) => {
    if (path === '/api/admin/login') {
      isLocked = false;
      return session();
    }
    if (path === '/api/admin/session') return session();
    return isLocked ? LOCKED() : reply(200, { users: [PERSON], hasMore: false, waitingForCode: 0 });
  });
  await screen.findByRole('table', { name: 'Users' });

  isLocked = true;
  await user.click(screen.getByRole('button', { name: 'Refresh' }));
  const dialog = await screen.findByRole('dialog', { name: 'Confirm that it is you' });
  await user.type(within(dialog).getByLabelText('Password', { selector: 'input' }), 'secret');
  await user.type(within(dialog).getByLabelText('Code from your phone'), '123456');
  await user.click(within(dialog).getByRole('button', { name: 'Open the Control Center' }));

  expect(await screen.findByRole('table', { name: 'Users' })).toBeInTheDocument();
  expect(screen.getByRole('searchbox')).toHaveValue('asha');
});

const entry = (id, at, name, detail = null) => ({
  id,
  at,
  name,
  detail,
  kind: name === 'logged_in' ? 'account' : 'usage',
  userId: 7,
  userName: 'Asha Rao',
  browser: 'chrome',
  system: 'android',
  device: 'phone',
});

test('the timeline of a person puts entries into visits and names them in words', async () => {
  const events = [
    entry(3, '2026-07-20T09:09:00.000Z', 'page_error', 'type_error'),
    entry(2, '2026-07-20T09:00:00.000Z', 'logged_in'),
    entry(1, '2026-07-19T09:00:00.000Z', 'report_viewed', 'month_to_date'),
  ];
  visit('/owner/users/7', (path) => {
    if (path === '/api/admin/session') return session();
    if (path === '/api/admin/users/7') return reply(200, { user: PERSON });
    if (path.startsWith('/api/admin/events')) return reply(200, { events, hasMore: false });
    return reply(200, { sessions: [], hasMore: false });
  });

  expect(await screen.findByText('About 9 min')).toBeVisible();
  expect(screen.getByText('One action')).toBeVisible();
  expect(screen.getByRole('heading', { level: 3, name: '20 Jul 2026' })).toBeVisible();
  expect(screen.getByText('A page had an error')).toHaveClass('text-danger');
  expect(screen.getByText('TypeError')).toBeVisible();
  expect(screen.getByText(/does not share usage/)).toBeVisible();
});

test('the overview shows small numbers as they are and says whom it counts', async () => {
  const overview = {
    users: 3,
    newThisWeek: 1,
    sharing: 2,
    activeToday: 1,
    activeWeek: 2,
    activeMonth: 2,
    perDay: [{ day: '2026-12-25', people: 1 }],
    needs: { failedLogins: { accounts: 1, most: 7 }, isFull: false },
    running: { databaseMs: 4, upSince: '2026-12-25T06:00:00.000Z' },
  };
  visit('/owner', (path) =>
    path === '/api/admin/session' ? session() : reply(200, overview)
  );

  expect(await screen.findByText(/the 2 of 3 people who share/)).toBeVisible();
  expect(screen.getByRole('link', { name: /1 account had 7 failed logins/ })).toHaveAttribute(
    'href',
    '/owner/security'
  );
  expect(screen.getByRole('table', { hidden: true })).toHaveTextContent('25 Dec');
});

test('a share of few people is given as two numbers, and of many also in percent', async () => {
  const features = {
    adoption: { active: 40, readings: 14, reports: 2, exports: 0, feedback: 0 },
    actions: [{ name: 'report_viewed', detail: 'monthly', times: 3 }],
    retention: [{ week: '2026-12-07', people: 3, weeks: [3, null] }],
  };
  visit('/owner/features', (path) =>
    path === '/api/admin/session' ? session() : reply(200, features)
  );

  expect(await screen.findByText('14 of 40, 35 %')).toBeVisible();
  expect(screen.getByRole('cell', { name: '–' })).toBeVisible();
  expect(screen.getByText('Opened a report, Monthly')).toBeVisible();
});

test('a switch asks first and sends one setting', async () => {
  const settings = {
    registrationOpen: true,
    countUsage: true,
    feedbackForm: true,
    csvExport: true,
    message: '',
    usageDays: 90,
    accountDays: 365,
  };
  const { user, fetch } = visit('/owner/settings', (path, options) => {
    if (path === '/api/admin/session') return session();
    return options.method === 'PUT' ? reply(204) : reply(200, { settings, fixed: {} });
  });

  await user.click(await screen.findByRole('button', { name: 'Switch off: New accounts' }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: 'Switch off' }));

  expect(await screen.findByText('Saved.')).toBeVisible();
  const [, sent] = fetch.mock.calls.find(([, options]) => options.method === 'PUT');
  expect(JSON.parse(sent.body)).toEqual({ name: 'registrationOpen', value: false });
});

test('one person with 2 devices is 1 of 1 on each, and one of a thing is said so', async () => {
  const website = {
    views: [{ page: 'dashboard', views: 1, people: 1 }],
    steps: [],
    visits: { visits: 1, ofOneAction: 1, usualSeconds: null },
    devices: [
      { kind: 'device', word: 'phone', people: 1 },
      { kind: 'device', word: 'computer', people: 1 },
    ],
    people: 1,
  };
  visit('/owner/website', (path) =>
    path === '/api/admin/session' ? session() : reply(200, website)
  );

  expect(await screen.findAllByText('1 of 1')).toHaveLength(2);
  expect(screen.getByText('1 view, 1 person')).toBeVisible();
  expect(screen.getByText('page view')).toBeVisible();
  expect(screen.getByText('visit of one action')).toBeVisible();
});

test("the owner's own entry has no link, and an empty filter says so", async () => {
  const event = {
    id: 2,
    at: '2026-12-25T06:00:00Z',
    kind: 'account',
    name: 'logged_in',
    detail: null,
    userId: 1,
    userName: 'Olive',
    isOwner: true,
    browser: 'chrome',
    system: 'linux',
    device: 'computer',
  };
  let events = [event];
  visit('/owner/activity', (path) =>
    path === '/api/admin/session' ? session() : reply(200, { events, hasMore: false })
  );

  expect(await screen.findByText('The owner')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'The owner' })).not.toBeInTheDocument();

  events = [];
  await userEvent.selectOptions(screen.getByLabelText('Device'), 'phone');

  expect(await screen.findByText('Nothing matches these filters.')).toBeVisible();
});
