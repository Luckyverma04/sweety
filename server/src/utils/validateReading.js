import { checkDate } from './dates.js';
import { check } from './httpError.js';
import { SLOTS } from './slots.js';

// 0 is not missing. It gets the 40 to 600 message.
function isMissing(value) {
  return value === undefined || value === null || value === '';
}

// Number.isInteger is false for anything that is not a number, such as the text "120".
function isAllowedValue(value) {
  return Number.isInteger(value) && value >= 40 && value <= 600;
}

export function validateReading(body = {}, today) {
  const { date, slot, value } = body;
  check(!isMissing(value), 'value', 'Please enter a glucose value.');
  check(isAllowedValue(value), 'value', 'Value must be between 40 and 600 mg/dl.');
  check(SLOTS.includes(slot), 'slot', 'Please choose a valid slot.');
  checkDate(date, today);
  return { date, slot, value };
}
