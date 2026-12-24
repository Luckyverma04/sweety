import { expect, test } from 'vitest';
import { addDays, formatFullDate, formatRange, getMonth, listDays } from '../src/dates.js';

test.each([
  ['2026-10-31', 1, '2026-11-01'],
  ['2026-12-31', 1, '2027-01-01'],
  ['2027-01-01', -1, '2026-12-31'],
  ['2024-02-28', 1, '2024-02-29'],
  ['2026-02-28', 1, '2026-03-01'],
  ['2024-03-01', -1, '2024-02-29'],
])('%s and %i day is %s', (date, count, result) => {
  expect(addDays(date, count)).toBe(result);
});

test('leaves a text that is not a date as it is', () => {
  expect(addDays('abc', 1)).toBe('abc');
});

test.each([
  ['2024-02-10', '2024-02-01', '2024-02-29'],
  ['2026-02-10', '2026-02-01', '2026-02-28'],
  ['2026-12-31', '2026-12-01', '2026-12-31'],
  ['2027-01-01', '2027-01-01', '2027-01-31'],
  ['2026-04-15', '2026-04-01', '2026-04-30'],
])('the month of %s is %s to %s', (date, from, to) => {
  expect(getMonth(date)).toEqual({ from, to });
});

test('lists every day across the end of a year', () => {
  expect(listDays('2026-12-30', '2027-01-02')).toEqual([
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ]);
});

test('writes dates in words', () => {
  expect(formatFullDate('2024-02-29')).toBe('Thursday, 29 February 2024');
  expect(formatRange('2026-12-01', '2026-12-31')).toBe('1 Dec 2026 – 31 Dec 2026');
  expect(formatRange('2027-01-01', '2027-01-01')).toBe('1 Jan 2027');
});
