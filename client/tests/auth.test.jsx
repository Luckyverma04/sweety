import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, holdAnswer, refusal, reply, sentBody } from './fakeFetch.js';

// The whole app at one address, for a person who is not logged in. answer is for every request
// after the first one, which asks who is logged in.
async function visit(path, answer) {
  const fetch = fakeFetch((address, options) =>
    address === '/api/auth/me' ? refusal(401, 'Please log in to continue.') : answer(options)
  );
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { level: 1 });
  return { user: userEvent.setup(), fetch };
}

const passwordField = () => screen.getByLabelText(/^Password/, { selector: 'input' });

async function fillIn(user, fields) {
  for (const [label, text] of Object.entries(fields)) {
    await user.type(screen.getByLabelText(label, { exact: true }), text);
  }
}

test('says that the server is waking up when the first answer takes over 4 seconds', async () => {
  vi.useFakeTimers();
  const answer = holdAnswer();
  fakeFetch(() => answer.answer);
  render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  expect(screen.getByRole('status')).toHaveTextContent('Loading…');

  await act(() => vi.advanceTimersByTimeAsync(4_000));
  expect(screen.getByRole('status')).toHaveTextContent(
    'The server is waking up. This can take a minute.'
  );

  await act(async () => answer.send(refusal(401, 'Please log in to continue.')));
  vi.useRealTimers();
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
});

describe.each([
  ['/login', 'Log in', 'Logging in…'],
  ['/register', 'Create account', 'Creating account…'],
])('%s', (path, send, sending) => {
  test('can show and hide the password', async () => {
    const { user } = await visit(path);
    expect(passwordField()).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordField()).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordField()).toHaveAttribute('type', 'password');
  });

  test('cannot be sent twice', async () => {
    const answer = holdAnswer();
    const { user, fetch } = await visit(path, () => answer.answer);

    await user.click(screen.getByRole('button', { name: send }));
    const busy = screen.getByRole('button', { name: sending });
    await user.click(busy);

    expect(busy).toBeDisabled();
    // One for who is logged in, and one for the form.
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('shows an error that belongs to no field at the top of the form', async () => {
    const message = 'Too many attempts. Please try again in a few minutes.';
    const { user } = await visit(path, () => refusal(429, message));

    await user.click(screen.getByRole('button', { name: send }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: send })).toBeEnabled();
  });
});

test('Login sends the email and password, and shows the message beside its field', async () => {
  const { user, fetch } = await visit('/login', () =>
    refusal(400, 'Please enter your password.', 'password')
  );

  await fillIn(user, { Email: 'test@example.com' });
  await user.click(screen.getByRole('button', { name: 'Log in' }));

  expect(await screen.findByText('Please enter your password.')).toBeVisible();
  // The focus moves in an effect, which may run after the message is there.
  await waitFor(() => expect(passwordField()).toHaveFocus());
  expect(passwordField()).toHaveAccessibleDescription('Please enter your password.');
  expect(sentBody(fetch, 1)).toEqual({ email: 'test@example.com', password: '' });
});

test('Register leads to Login with a message', async () => {
  const { user, fetch } = await visit('/register', () => reply(201, { user: {} }));

  await fillIn(user, {
    Name: 'Test User',
    Email: 'test@example.com',
    'Password (at least 8 characters)': 'test-password',
  });
  await user.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Your account is ready. Please log in.');
  expect(sentBody(fetch, 1)).toEqual({
    name: 'Test User',
    email: 'test@example.com',
    password: 'test-password',
  });
});

// The router takes these addresses as Login or Register too, but no scene has their spelling.
test.each(['/login//', '/register//', '/%6Cogin'])('shows a scene and a form at %s', async (path) => {
  await visit(path);

  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  expect(screen.getByText('A day has four moments.')).toBeInTheDocument();
});

test('shows the scene of the cabin on Login', async () => {
  await visit('/login');

  expect(screen.getByText('A day has four moments.')).toBeInTheDocument();
  expect(document.querySelector('[data-scene="login"]')).toBeInTheDocument();
});
