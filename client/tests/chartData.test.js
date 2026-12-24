import { expect, test } from 'vitest';
import { buildDays, getTicks } from '../src/chartData.js';

test('leaves a gap for a day or a slot without a reading, never a 0', () => {
  const readings = [
    { date: '2026-10-03', slot: 'after_lunch', value: 130 },
    { date: '2026-10-01', slot: 'morning_fasting', value: 95 },
  ];

  expect(buildDays('2026-10-01', '2026-10-03', readings)).toStrictEqual([
    { date: '2026-10-01', morning_fasting: 95 },
    { date: '2026-10-02' },
    { date: '2026-10-03', after_lunch: 130 },
  ]);
});

test.each([
  [[95, 140], [50, 100, 150]],
  [[40, 600], [0, 100, 200, 300, 400, 500, 600, 700]],
  [[100], [50, 100, 150]],
])('the axis has round numbers around %j', (values, ticks) => {
  expect(getTicks(values.map((value) => ({ value })))).toEqual(ticks);
});
