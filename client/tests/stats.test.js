import { expect, test } from 'vitest';
import { buildRanges } from '../src/chartData.js';
import { addMonths, getMonday, isRealDate } from '../src/dates.js';
import { getCoveredDays } from '../src/reports.js';
import { summarize } from '../src/stats.js';

const readingsOf = (...values) => values.map((value) => ({ value }));

test('the average has 1 decimal, and a half goes up, as in the reports of the server', () => {
  expect(summarize(readingsOf(101, 100, 100, 100)).average).toBe(100.3);
  expect(summarize(readingsOf(40, 600))).toEqual({
    count: 2,
    lowest: 40,
    highest: 600,
    average: 320,
  });
});

test('without readings there are no numbers, and no 0', () => {
  expect(summarize([])).toEqual({ count: 0, lowest: null, highest: null, average: null });
});

test('a day without readings has only its date in the chart', () => {
  const readings = [
    { date: '2026-10-01', value: 90 },
    { date: '2026-10-01', value: 150 },
  ];

  expect(buildRanges('2026-10-01', '2026-10-02', readings)).toEqual([
    { date: '2026-10-01', range: [90, 150], average: 120, lowest: 90, highest: 150 },
    { date: '2026-10-02' },
  ]);
});

test('knows the Monday of a week, a month later, and a day that does not exist', () => {
  expect(getMonday('2026-12-27')).toBe('2026-12-21');
  expect(getMonday('2026-12-21')).toBe('2026-12-21');
  expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
  expect(addMonths('2025-12-15', 1)).toBe('2026-01-15');
  expect(addMonths('abc', 1)).toBe('abc');
  expect(isRealDate('2026-02-30')).toBe(false);
});

test('says which days each report would cover, also in January', () => {
  expect(getCoveredDays('daily', '2026-01-15')).toEqual({ from: '2026-01-15', to: '2026-01-15' });
  expect(getCoveredDays('month-to-date', '2026-01-15')).toEqual({
    from: '2026-01-01',
    to: '2026-01-15',
  });
  expect(getCoveredDays('monthly', '2026-01-15')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  expect(getCoveredDays('daily', 'abc')).toBeNull();
});
