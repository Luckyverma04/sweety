import { expect, test } from 'vitest';
import { getGreeting, getSunStep } from '../src/greeting.js';

test.each([
  [3, 'Good evening'],
  [4, 'Good morning'],
  [11, 'Good morning'],
  [12, 'Good afternoon'],
  [16, 'Good afternoon'],
  [17, 'Good evening'],
  [23, 'Good evening'],
  [0, 'Good evening'],
  [null, 'Hello'],
  [undefined, 'Hello'],
])('at hour %s the greeting is "%s"', (hour, greeting) => {
  expect(getGreeting(hour)).toBe(greeting);
});

test.each([
  [3, 3],
  [4, -3],
  [9, -3],
  [10, -1],
  [12, -1],
  [13, 1],
  [18, 1],
  [19, 3],
])('at hour %s the sun stands at step %s', (hour, step) => {
  expect(getSunStep(hour)).toBe(step);
});
