import { expect, test } from 'vitest';
import { findDueTimes, instantOf, TIMES } from '../src/utils/reminderTimes.js';

const due = (zone, now, options) =>
  findDueTimes(zone, new Date(now), options).map(({ date, time }) => `${date} ${time}`);

test('there are 48 times in steps of 30 minutes', () => {
  expect([TIMES.length, TIMES[0], TIMES[1], TIMES.at(-1)]).toEqual([48, '00:00', '00:30', '23:30']);
});

test.each([
  ['Asia/Kolkata', '2026-10-15', '14:00', '2026-10-15T08:30:00.000Z'],
  ['Pacific/Kiritimati', '2026-10-15', '00:00', '2026-10-14T10:00:00.000Z'],
  ['Pacific/Pago_Pago', '2026-10-15', '23:30', '2026-10-16T10:30:00.000Z'],
  // New York, 8 March 2026: the clocks go from 02:00 to 03:00, so 02:30 does not exist.
  ['America/New_York', '2026-03-08', '02:30', '2026-03-08T07:30:00.000Z'],
  // 1 November 2026: 01:30 comes twice, and the first one counts.
  ['America/New_York', '2026-11-01', '01:30', '2026-11-01T05:30:00.000Z'],
  ['Europe/London', '2026-03-29', '01:30', '2026-03-29T01:30:00.000Z'],
  ['Europe/London', '2026-10-25', '01:30', '2026-10-25T00:30:00.000Z'],
])('in %s, %s %s is %s', (zone, date, time, instant) => {
  expect(instantOf(date, time, zone).toISOString()).toBe(instant);
});

test('a time is due from its moment until 2 hours later, and no longer', () => {
  // 14:00 in India is 08:30 UTC.
  expect(due('Asia/Kolkata', '2026-10-15T08:29:59Z')).not.toContain('2026-10-15 14:00');
  expect(due('Asia/Kolkata', '2026-10-15T08:30:00Z')).toContain('2026-10-15 14:00');
  expect(due('Asia/Kolkata', '2026-10-15T10:30:00Z')).toContain('2026-10-15 14:00');
  expect(due('Asia/Kolkata', '2026-10-15T10:30:01Z')).not.toContain('2026-10-15 14:00');
});

test('just after midnight the late times of yesterday are still due', () => {
  // 00:10 in India on the 16th.
  expect(due('Asia/Kolkata', '2026-10-15T18:40:00Z')).toEqual([
    '2026-10-15 22:30',
    '2026-10-15 23:00',
    '2026-10-15 23:30',
    '2026-10-16 00:00',
  ]);
});

test('on opening the app, everything earlier today is due too, but not all of yesterday', () => {
  const times = due('Asia/Kolkata', '2026-10-15T18:00:00Z', { isCatchUp: true });

  expect(times).toContain('2026-10-15 07:00');
  expect(times).toContain('2026-10-15 23:30');
  expect(times.filter((time) => !time.startsWith('2026-10-15'))).toEqual([]);
});

test('a skipped and a doubled time are each due once', () => {
  const spring = due('America/New_York', '2026-03-08T08:00:00Z');
  const autumn = due('America/New_York', '2026-11-01T06:45:00Z');

  expect(spring.filter((time) => time.endsWith('02:30'))).toEqual(['2026-03-08 02:30']);
  expect(autumn.filter((time) => time.endsWith('01:30'))).toEqual(['2026-11-01 01:30']);
});
