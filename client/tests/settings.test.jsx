import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, reply } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };
const DAY = '2026-12-25';
const readings = [{ id: 1, date: DAY, slot: 'after_lunch', value: 110 }];
const report = { from: DAY, to: DAY, highest: 110, lowest: 110, average: 110, count: 1, readings };

function visit(settings) {
  fakeFetch((path) =>
    path === '/api/auth/me'
      ? reply(200, { user: ANN, today: DAY, hour: 10, ...(settings && { settings }) })
      : reply(200, { report })
  );
  render(
    <MemoryRouter initialEntries={['/reports/daily']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

test('without settings a report can be saved, and there is no message', async () => {
  visit();

  expect(await screen.findByRole('button', { name: 'Save as CSV' })).toBeVisible();
  expect(screen.queryByText(/maintenance/)).not.toBeInTheDocument();
});

test('shows the message of the owner as plain text, and hides what is switched off', async () => {
  visit({ message: '<b>maintenance</b> on Sunday', isCsvOff: true });

  expect(await screen.findByText('<b>maintenance</b> on Sunday')).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Print' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Save as CSV' })).not.toBeInTheDocument();
});
