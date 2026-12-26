import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { fakeFetch, reply } from './fakeFetch.js';

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };
// A Wednesday just after a month end: its week and its 14 days start in November.
const TODAY = '2026-12-02';
const reading = (id, date, slot, value) => ({ id, date, slot, value });
const readings = [
  reading(1, '2026-12-02', 'morning_fasting', 100),
  reading(2, '2026-12-01', 'after_lunch', 180),
  reading(3, '2026-12-01', 'after_dinner', 140),
  reading(4, '2026-11-30', 'after_breakfast', 400),
  reading(5, '2026-11-20', 'after_lunch', 50),
];

function visit(today = TODAY) {
  const fetch = fakeFetch((path) =>
    path === '/api/auth/me'
      ? reply(200, { user: ANN, today, hour: 10 })
      : reply(200, { readings })
  );
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return fetch;
}

// The number under a label of the month tile.
async function monthNumber(label) {
  const heading = await screen.findByRole('heading', { name: 'This month so far' });
  return within(heading.closest('section')).getByText(label, { selector: 'dt' }).nextElementSibling
    .textContent;
}

test('asks for the readings from the start of the 14 days up to today', async () => {
  const fetch = visit();
  await screen.findByRole('heading', { name: '14 days to 2 Dec' });

  const paths = fetch.mock.calls.map(([path]) => path);
  expect(paths).toContain('/api/readings?from=2026-11-19&to=2026-12-02');
});

test('asks from the 1st of the month when that is more than 14 days back', async () => {
  const fetch = visit('2026-12-25');
  await screen.findByRole('heading', { name: '14 days to 25 Dec' });

  const paths = fetch.mock.calls.map(([path]) => path);
  expect(paths).toContain('/api/readings?from=2026-12-01&to=2026-12-25');
});

test('counts only the days of this month in the month tile', async () => {
  visit();

  expect(await monthNumber('Average')).toBe('140.0mg/dl');
  expect(await monthNumber('Highest')).toBe('180');
  expect(await monthNumber('Lowest')).toBe('100');
  expect(await monthNumber('Readings')).toBe('3');
});

test('says for each day of the week how many readings it has', async () => {
  visit();

  const day = (name) => screen.findByRole('button', { name });
  expect(await day('30 Nov 2026, 1 of 4 recorded')).toHaveTextContent('1/4');
  expect(await day('1 Dec 2026, 2 of 4 recorded')).toHaveTextContent('2/4');
  expect(await day('2 Dec 2026, 1 of 4 recorded')).toHaveTextContent('1/4');
});

test('does not open a day that is still to come, and counts nothing for it', async () => {
  visit();
  const tomorrow = await screen.findByRole('button', { name: '3 Dec 2026' });

  expect(tomorrow).toBeDisabled();
  expect(tomorrow).not.toHaveTextContent('/4');
});
