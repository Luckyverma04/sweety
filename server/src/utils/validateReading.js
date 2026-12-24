import { checkDate } from './dates.js';
import { check } from './httpError.js';
import { SLOTS } from './slots.js';

// 0 is not missing. It gets the 40 to 600 message.
function isMissing(value) {
  return value === undefined || value === null || value === '';
}

export function validateReading(body = {}, today) {
  const { date, slot, value } = body;
  check(!isMissing(value), 'value', 'Please enter a glucose value.');
  // Number.isInteger is false for 95.5, and also for anything that is not a number, such as "120".
  check(
    Number.isInteger(value),
    'value',
    'Value must be a whole number between 40 and 600 mg/dl.'
  );
  check(value >= 40 && value <= 600, 'value', 'Value must be between 40 and 600 mg/dl.');
  check(SLOTS.includes(slot), 'slot', 'Please choose a valid slot.');
  checkDate(date, today);
  return { date, slot, value };
}
