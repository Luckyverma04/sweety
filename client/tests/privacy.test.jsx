import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, refusal, reply, sentBody } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };
const FACTS = { isCollecting: true, usageDays: 90, accountDays: 365, sendsEmails: false };
const QUESTION = 'May Sweety count which pages and features you use?';

// Opens the app at an address. usage is what /me says; without me, nobody is logged in.
function visit(path, { me = { usage: 'ask' }, facts = FACTS } = {}) {
  const fetch = fakeFetch((address, options) => {
    if (address === '/api/auth/me') {
      if (!me) return refusal(401, 'Please log in to continue.');
      return reply(200, { user: ANN, today: '2026-12-25', hour: 10, ...me });
    }
    if (address === '/api/privacy') return reply(200, facts);
    // The Reminders section of the Settings page asks for its settings, and has its own tests.
    if (address === '/api/reminders/settings') return new Promise(() => {});
    if (options.method === 'GET') return reply(200, { readings: [] });
    return reply(204);
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return { user: userEvent.setup(), fetch };
}

const sent = (fetch) => fetch.mock.calls.filter(([path]) => path === '/api/auth/usage');
const question = () => screen.queryByRole('region', { name: QUESTION });

test.each([
  ['Yes', true],
  ['No', false],
])('"%s" is saved, and the question goes', async (label, share) => {
  const { user, fetch } = visit('/dashboard');

  const card = await screen.findByRole('region', { name: QUESTION });
  const [yes, no] = within(card).getAllByRole('button');
  expect(yes.className).toBe(no.className);
  await user.click(within(card).getByRole('button', { name: label }));

  expect(await screen.findByText(/You can change this on the Privacy page/)).toBeVisible();
  expect(question()).not.toBeInTheDocument();
  expect(sent(fetch)).toHaveLength(1);
  expect(JSON.parse(sent(fetch)[0][1].body)).toEqual(share ? { share, version: 2 } : { share });
});

test.each([['off'], ['on'], [undefined]])('with usage %s nobody is asked', async (usage) => {
  const { fetch } = visit('/dashboard', { me: { usage } });

  await screen.findByRole('button', { name: /Account of/ });
  expect(question()).not.toBeInTheDocument();
  expect(sent(fetch)).toEqual([]);
});

test('the privacy page needs no login and asks nothing of someone who is not logged in', async () => {
  visit('/privacy', { me: null });

  expect(await screen.findByRole('heading', { name: 'Your diary' })).toBeVisible();
  expect(screen.getByText(/For 90 days/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument();
  expect(screen.queryByText(/collects no usage statistics/)).not.toBeInTheDocument();
});

test('without an owner it says that nothing is counted', async () => {
  visit('/privacy', { me: {}, facts: { ...FACTS, isCollecting: false } });

  expect(await screen.findByText('This server collects no usage statistics.')).toBeVisible();
  expect(screen.queryByText(/For 90 days/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Control Center/)).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Your choice' })).not.toBeInTheDocument();
});

test('the choice can be changed on the privacy page, where it is asked once', async () => {
  const { user, fetch } = visit('/privacy', { me: { usage: 'on' } });

  const no = await screen.findByRole('button', { name: 'No' });
  expect(screen.getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByText(QUESTION)).toHaveLength(1);
  await user.click(no);

  expect(await screen.findByText(/You said no/)).toBeVisible();
  expect(sentBody(fetch, fetch.mock.calls.findIndex(([path]) => path === '/api/auth/usage'))).toEqual({
    share: false,
  });
});

test('the account is deleted only with the password, and the page then says so', async () => {
  const answers = [refusal(400, 'This password is wrong.', 'password'), reply(204)];
  let isDeleted = false;
  const fetch = fakeFetch((address, options) => {
    if (address === '/api/auth/me') {
      return isDeleted
        ? refusal(401, 'Please log in to continue.')
        : reply(200, { user: ANN, today: '2026-12-25', hour: 10 });
    }
    if (address === '/api/privacy') return reply(200, FACTS);
    expect(options.method).toBe('DELETE');
    isDeleted = answers.length === 1;
    return answers.shift();
  });
  render(
    <MemoryRouter initialEntries={['/privacy']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  const user = userEvent.setup();

  await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete your account?' });
  const password = within(dialog).getByLabelText('Your password', { selector: 'input' });
  await user.type(password, 'wrong-one');
  await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('This password is wrong.');

  await user.clear(password);
  await user.type(password, 'long-enough');
  await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));

  expect(await screen.findByText('Your account and your diary have been deleted.')).toBeVisible();
  const requests = fetch.mock.calls.filter(([path]) => path === '/api/auth/account');
  expect(JSON.parse(requests[1][1].body)).toEqual({ password: 'long-enough' });
});

test('after an old yes, the question says what is new and nothing is pressed', async () => {
  const { user, fetch } = visit('/dashboard', { me: { usage: 'again' } });

  const card = await screen.findByRole('region', { name: 'May Sweety count more of what you use?' });
  expect(card).toHaveTextContent(/counts more than before: your path through the pages/);
  expect(card).toHaveTextContent(/Nothing is counted until you say yes/);
  await user.click(within(card).getByRole('button', { name: 'Yes' }));

  expect(JSON.parse(sent(fetch)[0][1].body)).toEqual({ share: true, version: 2 });
});

test.each([['again'], ['old']])('the privacy page shows no choice as taken for "%s"', async (usage) => {
  visit('/privacy', { me: { usage } });

  expect(await screen.findByText(/before Sweety began to count more/)).toBeVisible();
  for (const name of ['Yes', 'No']) {
    expect(screen.getByRole('button', { name })).not.toHaveAttribute('aria-pressed', 'true');
  }
});

test('the settings page asks by itself, once, and sends the version', async () => {
  const { user, fetch } = visit('/settings', { me: { usage: 'again' } });

  expect(await screen.findByText(/before Sweety began to count more/)).toBeVisible();
  expect(screen.getAllByRole('button', { name: 'Yes' })).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Yes' }));

  expect(JSON.parse(sent(fetch)[0][1].body)).toEqual({ share: true, version: 2 });
});

test.each([
  [true, /kept in your browser, and if you say yes to counting, a change of it is also counted\./],
  [false, /kept in your browser\./],
])('says what happens to the theme, when the server counts: %s', async (isCollecting, words) => {
  visit('/privacy', { me: null, facts: { ...FACTS, isCollecting } });

  expect(await screen.findByText(words)).toBeVisible();
});
