import { expect, test } from 'vitest';
import { describeUsualTime, getNextSlot, getSlotState } from '../src/slotTimes.js';

test.each([
  ['morning_fasting', 'Usually around 7:00 AM'],
  ['after_breakfast', 'Usually around 9:30 AM'],
  ['after_lunch', 'Usually around 2:00 PM'],
  ['after_dinner', 'Usually around 9:00 PM'],
])('says when %s is usually taken', (slot, words) => {
  expect(describeUsualTime(slot)).toBe(words);
});

test.each([
  ['recorded', { isRecorded: true, isToday: true, hour: 8 }],
  ['upcoming', { isToday: true, hour: 13 }],
  ['missing', { isToday: true, hour: 14 }],
  ['missing', { isToday: false, hour: 8 }],
  ['missing', { isToday: true, hour: null }],
])('after lunch is %s', (state, when) => {
  expect(getSlotState('after_lunch', when)).toBe(state);
});

test('the next reading is the first one still to come, or else the first one that is missing', () => {
  expect(getNextSlot([], 12)).toBe('after_lunch');
  expect(getNextSlot(['after_lunch'], 12)).toBe('after_dinner');
  expect(getNextSlot(['after_breakfast'], 23)).toBe('morning_fasting');
  expect(getNextSlot(['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'], 8)).toBe(
    undefined
  );
});
