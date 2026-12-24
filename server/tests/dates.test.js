import { expect, test } from 'vitest';
import { getPreviousMonthStart, getToday } from '../src/utils/dates.js';

test('a new day starts at midnight in the given time zone', () => {
  const beforeMidnight = new Date('2026-10-14T18:29:59Z');
  const midnight = new Date('2026-10-14T18:30:00Z');

  expect(getToday(beforeMidnight, 'Asia/Kolkata')).toBe('2026-10-14');
  expect(getToday(midnight, 'Asia/Kolkata')).toBe('2026-10-15');
  expect(getToday(midnight, 'UTC')).toBe('2026-10-14');
});

test.each([
  ['2026-10-15', '2026-09-01'],
  ['2026-01-01', '2025-12-01'],
  ['2024-03-31', '2024-02-01'],
])('the month before %s starts on %s', (date, expected) => {
  expect(getPreviousMonthStart(date)).toBe(expected);
});
