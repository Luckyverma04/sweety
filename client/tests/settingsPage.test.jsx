import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, reply } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };

async function visit(profile) {
  const me = { user: ANN, today: '2026-12-25', hour: 10, ...profile };
  // The Reminders section asks for its settings. It has its own tests in reminders.test.jsx.
  fakeFetch((path) => (path === '/api/reminders/settings' ? new Promise(() => {}) : reply(200, me)));
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: 'Settings' });
}

const section = (name) => screen.queryByRole('heading', { name });

test('shows the profile, the themes, privacy and the way to delete the account', async () => {
  await visit();

  expect(screen.getByText('ann@example.com', { selector: 'dd' })).toBeInTheDocument();
  expect(screen.getAllByRole('radio')).toHaveLength(3);
  expect(screen.getByRole('link', { name: 'Read about privacy' })).toBeInTheDocument();
  expect(section('Delete your account')).toBeInTheDocument();
});

test('offers the usage choice and feedback only where they apply', async () => {
  await visit();
  expect(section('Your choice')).not.toBeInTheDocument();
  expect(section('Feedback')).not.toBeInTheDocument();
});

test('offers the usage choice and feedback on a server with an owner', async () => {
  await visit({ usage: 'on', canSendFeedback: true });

  expect(section('Your choice')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Send feedback' })).toBeInTheDocument();
});

test('the owner is not offered to delete the account', async () => {
  await visit({ user: { ...ANN, isOwner: true } });

  expect(section('Delete your account')).not.toBeInTheDocument();
});
