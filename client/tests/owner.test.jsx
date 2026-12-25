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
