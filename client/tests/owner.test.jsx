import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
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
