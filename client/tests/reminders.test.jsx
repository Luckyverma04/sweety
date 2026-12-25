import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, refusal, reply, sentBody } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };
const DAY = '2026-12-25';
const SLOTS = {
  morning_fasting: { isOn: true, time: '07:00' },
  after_breakfast: { isOn: true, time: '09:30' },
  after_lunch: { isOn: true, time: '14:30' },
  after_dinner: { isOn: false, time: '21:00' },
};
const lunch = {
  id: 7,
  date: DAY,
  slot: 'after_lunch',
  time: '14:30',
  dueAt: `${DAY}T09:00:00.000Z`,
  state: 'unread',
  snoozedUntil: null,
  snoozedTime: null,
};

// A server with one unread reminder, whose answers change as the page asks for changes.
function startServer({ isOn = true, owner = false, profile = {}, readings = [] } = {}) {
  let reminder = lunch;
  let settings = { isOn, byEmail: false, timeZone: null, slots: SLOTS };
  return fakeFetch((path, { method, body }) => {
    const unread = reminder.state === 'unread' ? 1 : 0;
    if (path === '/api/auth/me') {
      return reply(200, {
        user: owner ? { ...ANN, isOwner: true } : ANN,
        today: DAY,
        hour: 8,
        ...(isOn && { reminderSlots: SLOTS, unreadReminders: unread }),
        ...profile,
      });
    }
    if (path.startsWith('/api/reminders?page=')) {
      return reply(200, { reminders: [reminder], hasMore: false, unread });
    }
    if (path === '/api/reminders/settings') {
      if (method === 'PUT') settings = JSON.parse(body);
      return reply(200, { settings, defaultTimeZone: 'Asia/Kolkata', emailState: 'unconfirmed' });
    }
    if (path === '/api/reminders/7/snooze') {
      reminder = { ...reminder, state: 'snoozed', snoozedTime: '15:30' };
      return reply(200, { snoozedUntil: `${DAY}T10:00:00.000Z` });
    }
    if (path === '/api/reminders/7/dismiss') return refusal(404, 'This reminder does not exist.');
    if (path.startsWith('/api/readings')) return reply(200, { readings });
    return reply(404, { error: { field: null, message: 'This address does not exist.' } });
  });
}

function visit(address = '/dashboard') {
  render(
    <MemoryRouter initialEntries={[address]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return userEvent.setup();
}

test('the bell says how many are unread, and the list puts one off for an hour', async () => {
  const fetch = startServer();
  const user = visit();

  await user.click(await screen.findByRole('button', { name: 'Reminders, 1 unread' }));
  const dialog = await screen.findByRole('dialog', { name: 'Reminders' });
  expect(await within(dialog).findByText('Today, 2:30 PM')).toBeVisible();
  await user.click(
    within(dialog).getByRole('button', { name: 'In 1 hour: After lunch, 25 Dec 2026' })
  );

  expect(await within(dialog).findByText('Again at 3:30 PM')).toBeVisible();
  expect(within(dialog).getByRole('status')).toHaveTextContent('You will be reminded in 1 hour.');
  expect(fetch.mock.calls.some(([path]) => path === '/api/reminders/7/snooze')).toBe(true);
  await user.keyboard('{Escape}');
  const bell = screen.getByRole('button', { name: 'Reminders' });
  await waitFor(() => expect(bell).toHaveFocus());
});

test('a refused change is said in the list', async () => {
  startServer();
  const user = visit();

  await user.click(await screen.findByRole('button', { name: /^Reminders/ }));
  await user.click(await screen.findByRole('button', { name: /^Dismiss: After lunch/ }));

  expect(await screen.findByRole('alert')).toHaveTextContent('This reminder does not exist.');
});

test("the Dashboard uses the person's own times, and names the next reminder", async () => {
  startServer({ profile: { hour: 12 } });
  visit();

  expect(await screen.findByText('Reminder at 2:30 PM')).toBeVisible();
  // Upcoming at 12: the card of lunch has the person's time, and dinner, which is off, the usual one.
  const card = (name) => screen.getByRole('heading', { name }).closest('li');
  expect(card('After lunch')).toHaveTextContent('Around 2:30 PM');
  expect(card('After dinner')).toHaveTextContent('Around 9:00 PM');
  expect(screen.queryByRole('link', { name: 'Set a reminder' })).not.toBeInTheDocument();
});

test('without reminders the next box offers to set one, and the list says they are off', async () => {
  startServer({ isOn: false });
  const user = visit();

  expect(await screen.findByRole('link', { name: 'Set a reminder' })).toHaveAttribute(
    'href',
    '/settings#reminders'
  );
  await user.click(screen.getByRole('button', { name: 'Reminders' }));
  expect(await screen.findByText('Reminders are off.')).toBeVisible();
});

test('the owner has no bell and no Reminders section', async () => {
  startServer({ isOn: false, owner: true });
  visit('/settings');

  expect(await screen.findByRole('heading', { name: 'Theme' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Reminders/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Reminders' })).not.toBeInTheDocument();
});

test('Settings saves every choice at once, and says why there is no email yet', async () => {
  const fetch = startServer({ isOn: false });
  const user = visit('/settings#reminders');

  await user.click(await screen.findByRole('checkbox', { name: 'Remind me' }));
  await user.click(screen.getByRole('checkbox', { name: 'After dinner' }));
  await user.selectOptions(screen.getByLabelText('Time for After dinner'), '8:30 PM');
  await user.selectOptions(screen.getByLabelText('Your time zone'), 'Europe/London');
  expect(screen.getByRole('checkbox', { name: 'Also send an email' })).toBeDisabled();
  expect(screen.getByText(/Forgot password/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Save reminders' }));

  expect(await screen.findByText('Your reminders were saved.')).toBeVisible();
  const put = fetch.mock.calls.findIndex(([, options]) => options.method === 'PUT');
  expect(sentBody(fetch, put)).toEqual({
    isOn: true,
    byEmail: false,
    timeZone: 'Europe/London',
    slots: { ...SLOTS, after_dinner: { isOn: true, time: '20:30' } },
  });
});

test('after a move west the later day can be looked at, and nothing added to it', async () => {
  const tomorrow = '2026-12-26';
  const reading = { id: 3, date: tomorrow, slot: 'after_lunch', value: 112 };
  startServer({ profile: { lastDay: tomorrow }, readings: [reading] });
  const user = visit();

  await user.click(await screen.findByRole('button', { name: /^26 Dec 2026, / }));

  expect(await screen.findByRole('button', { name: 'Edit After lunch' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Add After dinner' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '27 Dec 2026' })).toBeDisabled();
});
