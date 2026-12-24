import { config } from '../config.js';
import { check } from './httpError.js';

// Years start at 1000: PostgreSQL has no year 0, and a date picker sends 0202 while 2026 is typed.
const DATE_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}$/;

export function getToday(now = new Date(), timeZone = config.timeZone) {
  // The en-CA format is YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
}

export function getPreviousMonthStart(date) {
  const [year, month] = date.split('-').map(Number);
  // Date.UTC counts months from 0, so the previous month is month - 2. January becomes December.
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10);
}

function isRealDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const day = new Date(value);
  // JavaScript turns 2026-02-30 into 2 March, so the result must still be the same date.
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

export function checkDate(date, today) {
  check(isRealDate(date), 'date', 'Please enter a valid date.');
  // YYYY-MM-DD text sorts in date order.
  check(date <= today, 'date', 'Date cannot be in the future.');
}
