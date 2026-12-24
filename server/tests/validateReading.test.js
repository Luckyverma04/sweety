import { expect, test } from 'vitest';
import { validateReading } from '../src/utils/validateReading.js';

const TODAY = '2026-10-15';
const READING = { date: TODAY, slot: 'after_lunch', value: 120 };

const NO_VALUE = 'Please enter a glucose value.';
const NOT_WHOLE = 'Value must be a whole number between 40 and 600 mg/dl.';
const WRONG_VALUE = 'Value must be between 40 and 600 mg/dl.';
const WRONG_SLOT = 'Please choose a valid slot.';
const WRONG_DATE = 'Please enter a valid date.';
const FUTURE_DATE = 'Date cannot be in the future.';

function expectError(body, field, message) {
  const error = expect.objectContaining({ status: 400, field, message });
  expect(() => validateReading(body, TODAY)).toThrow(error);
}

test('returns only the date, slot and value', () => {
  expect(validateReading({ ...READING, user_id: 2 }, TODAY)).toEqual(READING);
});

test.each([40, 600])('accepts the value %i', (value) => {
  expect(validateReading({ ...READING, value }, TODAY).value).toBe(value);
});

test.each([undefined, null, ''])('%j is a missing value', (value) => {
  expectError({ ...READING, value }, 'value', NO_VALUE);
});

test.each([95.5, 39.9, 600.1, Infinity, NaN, '120', '95.5', ' ', 'NaN', true, [], [120], {}])(
  'asks for a whole number instead of %j',
  (value) => {
    expectError({ ...READING, value }, 'value', NOT_WHOLE);
  }
);

test.each([0, 39, 601, -120, 1e21])('refuses the whole number %j', (value) => {
  expectError({ ...READING, value }, 'value', WRONG_VALUE);
});

test.each([undefined, null, '', 'midnight', 'After lunch', 'constructor', 1, ['after_lunch']])(
  'refuses the slot %j',
  (slot) => {
    expectError({ ...READING, slot }, 'slot', WRONG_SLOT);
  }
);

test.each(['2026-10-14', '2024-02-29', '1000-01-01'])('accepts the date %s', (date) => {
  expect(validateReading({ ...READING, date }, TODAY).date).toBe(date);
});

test.each([
  ...[undefined, null, '', 20261015, true, ['2026-10-15'], {}],
  ...['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-10-00', '2026-10-32'],
  ...['2026-2-3', '15-10-2026', '20261015', '2026-10-15T00:00', ' 2026-10-15', '2026-10-15\n'],
  ...['0000-01-01', '0202-10-15', '12026-10-15', '-2026-10-15', 'today'],
])('refuses the date %j', (date) => {
  expectError({ ...READING, date }, 'date', WRONG_DATE);
});

test.each(['2026-10-16', '2027-01-01', '9999-12-31'])('refuses the future date %s', (date) => {
  expectError({ ...READING, date }, 'date', FUTURE_DATE);
});

test('reports only the first problem, in the order value, slot, date', () => {
  expectError(undefined, 'value', NO_VALUE);
  expectError({}, 'value', NO_VALUE);
  expectError({ value: 95.5 }, 'value', NOT_WHOLE);
  expectError({ value: 0 }, 'value', WRONG_VALUE);
  expectError({ value: 120 }, 'slot', WRONG_SLOT);
  expectError({ value: 120, slot: 'after_lunch' }, 'date', WRONG_DATE);
});
