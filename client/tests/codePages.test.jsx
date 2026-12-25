import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, refusal, reply, sentBody } from './fakeFetch.js';

const EMAIL = 'test@example.com';
const PASSWORD = 'test-password';
const ACCOUNT = { id: 1, name: 'Test User', email: EMAIL };
const WRONG_CODE = 'This code is wrong or has expired. Check it, or send a new one.';
const waiting = () => ({ email: EMAIL, resendAt: Date.now() + 60_000 });

// What the page has put into the browser's history, which outlives a refresh and a log out.
const browserHistory = {};

function HistoryProbe() {
  const { state } = useLocation();
  // A layout effect runs in the same commit as the page. A later one could still be waiting when
  // the heading is already found.
  useLayoutEffect(() => {
    browserHistory.state = state;
  }, [state]);
  return null;
}

// Opens the app at an address, for a person who is not logged in. answers has what the server says,
// in order, after the first request, which asks who is logged in.
async function visit(pathname, { state, answers = [] } = {}) {
  const queue = [refusal(401, 'Please log in to continue.'), ...answers];
  const fetch = fakeFetch(() => queue.shift());
  // What an earlier test has left there must not count for this one.
  delete browserHistory.state;
  render(
    <MemoryRouter initialEntries={[{ pathname, state }]}>
      <AuthProvider>
        <App />
        <HistoryProbe />
      </AuthProvider>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { level: 1 });
  return { user: userEvent.setup(), fetch };
}

const field = (label) => screen.getByLabelText(label, { selector: 'input' });
const button = (name) => screen.getByRole('button', { name });
const findHeading = (name) => screen.findByRole('heading', { name });

test('a new account needs the code from the email, but not the password again', async () => {
  const { user, fetch } = await visit('/register', {
    answers: [reply(202, { resendInSeconds: 60 }), refusal(400, WRONG_CODE, 'code')],
  });
  await user.type(field('Name'), 'Test User');
  await user.type(field('Email'), EMAIL);
  await user.type(field(/^Password/), PASSWORD);
  await user.click(button('Create account'));

  expect(await findHeading('Check your email')).toBeVisible();
  expect(screen.getByText(EMAIL)).toBeVisible();
  expect(field('6-digit code')).toHaveFocus();
  expect(field('6-digit code')).toHaveAttribute('autocomplete', 'one-time-code');
  expect(field('6-digit code')).toHaveAttribute('inputmode', 'numeric');
  expect(screen.queryByLabelText('Your password')).not.toBeInTheDocument();
  await user.type(field('6-digit code'), '123456');
  await user.click(button('Verify email'));

  expect(await screen.findByText(WRONG_CODE)).toBeVisible();
  // The focus moves in an effect, which may run after the message is there.
  await waitFor(() => expect(field('6-digit code')).toHaveFocus());
  expect(fetch.mock.calls[2][0]).toBe('/api/auth/verify-email');
  expect(sentBody(fetch, 2)).toEqual({ email: EMAIL, password: PASSWORD, code: '123456' });
});

test('after a refresh the page asks for the password, and the right code logs in', async () => {
  const { user, fetch } = await visit('/verify-email', {
    state: waiting(),
    answers: [reply(201, { user: ACCOUNT }), reply(200, { user: ACCOUNT, today: '2026-10-15' })],
  });
  await user.type(field('6-digit code'), '123456');
  await user.type(field('Your password'), PASSWORD);
  await user.click(button('Verify email'));

  expect(await screen.findByRole('button', { name: /Account of/ })).toBeVisible();
  expect(sentBody(fetch, 1)).toEqual({ email: EMAIL, password: PASSWORD, code: '123456' });
});

test('Login leads to the code page while an account is not finished', async () => {
  const { user } = await visit('/login', { answers: [reply(202, { resendInSeconds: 41 })] });
  await user.type(field('Email'), EMAIL);
  await user.type(field('Password'), PASSWORD);
  await user.click(button('Log in'));

  expect(await findHeading('Check your email')).toBeVisible();
  expect(button(/^Send a new code in 4[01] s$/)).toBeVisible();
});

test('during the wait the button sends nothing', async () => {
  const { user, fetch } = await visit('/verify-email', { state: waiting() });

  await user.click(button(/^Send a new code in \d+ s$/));

  expect(button(/^Send a new code/)).toHaveAttribute('aria-disabled', 'true');
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('after the wait, a new code is asked for and the wait starts again', async () => {
  const { user, fetch } = await visit('/verify-email', {
    state: { email: EMAIL, resendAt: 0 },
    answers: [reply(202, { resendInSeconds: 3600 })],
  });
  await user.type(field('Your password'), PASSWORD);
  await user.click(button('Send a new code'));

  expect(await screen.findByText(/Only the newest code works/)).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Send a new code in 60 min' })).toBeVisible();
  expect(fetch.mock.calls[1][0]).toBe('/api/auth/login');
  expect(sentBody(fetch, 1)).toMatchObject({ email: EMAIL, password: PASSWORD });
});

test.each([
  ['/register', 'Create account', { Name: 'Test User', Email: EMAIL }],
  ['/login', 'Log in', { Email: EMAIL }],
])('%s keeps no password in the history of the browser', async (path, send, fields) => {
  const answers = [reply(202, { resendInSeconds: 0 }), reply(202, { resendInSeconds: 60 })];
  const { user } = await visit(path, { answers });
  for (const [label, text] of Object.entries(fields)) await user.type(field(label), text);
  await user.type(field(/^Password/), PASSWORD);
  await user.click(button(send));
  await findHeading('Check your email');

  expect(Object.keys(browserHistory.state).sort()).toEqual(['email', 'resendAt']);

  // A new code writes the history again.
  await user.click(button('Send a new code'));
  await screen.findByRole('button', { name: /^Send a new code in/ });

  expect(Object.keys(browserHistory.state).sort()).toEqual(['email', 'resendAt']);
  expect(JSON.stringify(browserHistory.state)).not.toContain(PASSWORD);
});

test('the code page without an email leads to Login', async () => {
  await visit('/verify-email');

  expect(await findHeading('Log in')).toBeVisible();
});

test('a forgotten password is replaced with a code, then Login says so', async () => {
  const { user, fetch } = await visit('/login', {
    answers: [reply(202, { resendInSeconds: 60 }), reply(204)],
  });
  await user.click(screen.getByRole('link', { name: 'Forgot password?' }));
  await user.type(field('Email'), EMAIL);
  await user.click(button('Send a code'));

  expect(await findHeading('New password')).toBeVisible();
  await user.type(field('6-digit code'), '123456');
  await user.type(field(/^New password/), 'another-password');
  await user.click(screen.getByRole('button', { name: 'Show password' }));
  expect(field(/^New password/)).toHaveAttribute('type', 'text');
  await user.click(button('Change password'));

  expect(await findHeading('Log in')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Your password was changed. Please log in.');
  expect(sentBody(fetch, 1)).toEqual({ email: EMAIL });
  expect(sentBody(fetch, 2)).toEqual({ email: EMAIL, code: '123456', password: 'another-password' });
});

test('a new reset code is asked for with the email only', async () => {
  const { user, fetch } = await visit('/reset-password', {
    state: { email: EMAIL, resendAt: 0 },
    answers: [reply(202, { resendInSeconds: 60 })],
  });
  await user.click(button('Send a new code'));

  expect(await screen.findByText(/Only the newest code works/)).toBeVisible();
  expect(fetch.mock.calls[1][0]).toBe('/api/auth/forgot-password');
  expect(sentBody(fetch, 1)).toEqual({ email: EMAIL });
});

test('a server without emails says so', async () => {
  const message = 'This server does not send emails, so it cannot reset a password.';
  const { user } = await visit('/forgot-password', { answers: [refusal(503, message)] });
  await user.click(button('Send a code'));

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
});

test('the new password page without an email leads to Forgot password', async () => {
  await visit('/reset-password');

  expect(await findHeading('Forgot password?')).toBeVisible();
});
