import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { setSharingUsage } from '../src/api.js';
import ReportDetails from '../src/components/ReportDetails.jsx';
import { fakeFetch, reply, sentBody } from './fakeFetch.js';

const DAY = { from: '2026-10-15', to: '2026-10-15' };

function show(report) {
  render(
    <MemoryRouter>
      <ReportDetails type="daily" covers="Every reading of the selected date." report={report} />
    </MemoryRouter>
  );
}

// The number under a heading such as Average.
function number(label) {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling.textContent;
}

test.each([
  [110, '110.0'],
  [100.3, '100.3'],
])('shows the average %s with 1 decimal', (average, shown) => {
  const readings = [{ id: 1, date: DAY.from, slot: 'after_lunch', value: 110 }];
  show({ ...DAY, highest: 130, lowest: 90, average, count: 1, readings });

  expect(number('Average')).toBe(`${shown}mg/dl`);
  expect(number('Highest')).toBe('130mg/dl');
  expect(number('Lowest')).toBe('90mg/dl');
  expect(number('Readings')).toBe('1');
});

test('says that an empty report is empty, and shows no numbers', () => {
  show({ ...DAY, highest: null, lowest: null, average: null, count: 0, readings: [] });

  expect(screen.getByText('No readings for this period yet.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Add a reading for 15 Oct 2026' })).toHaveAttribute(
    'href',
    '/readings?date=2026-10-15'
  );
  expect(screen.queryByText('Average')).toBeNull();
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Save as CSV' })).toBeNull();
});

test('never shows a missing reading as 0', () => {
  const readings = [{ id: 1, date: DAY.from, slot: 'after_lunch', value: 110 }];
  show({ ...DAY, highest: 110, lowest: 110, average: 110, count: 1, readings });

  const row = screen.getByRole('row', { name: /15 Oct 2026/ });
  const cells = within(row).getAllByRole('cell');
  expect(cells).toHaveLength(4);
  expect(cells[2]).toHaveTextContent('110');
  for (const cell of [cells[0], cells[1], cells[3]]) {
    expect(cell).toHaveTextContent('No reading');
    expect(cell).not.toHaveTextContent('0');
  }
});

test('saving a report as a file is told by the kind of report only, and only after a yes', async () => {
  const fetch = fakeFetch(() => reply(204));
  URL.createObjectURL = () => 'blob:report';
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const readings = [{ id: 1, date: DAY.from, slot: 'after_lunch', value: 110 }];
  show({ ...DAY, highest: 110, lowest: 110, average: 110, count: 1, readings });
  const save = screen.getByRole('button', { name: 'Save as CSV' });

  await userEvent.click(save);
  expect(fetch).not.toHaveBeenCalled();
  setSharingUsage(true);
  await userEvent.click(save);
  setSharingUsage(false);

  expect(sentBody(fetch)).toEqual({ name: 'csv_exported', detail: 'daily' });
});
