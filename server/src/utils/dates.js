import { config } from '../config.js';
import { check } from './httpError.js';

// Years start at 1000: PostgreSQL has no year 0, and a date picker sends 0202 while 2026 is typed.
const DATE_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}$/;

export function getToday(now = new Date(), timeZone = config.timeZone) {
  // The en-CA format is YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
}

// A person's own time zone, when they chose one. Everything that asks what day it is for a person
// goes through this.
export const zoneOf = (user) => user?.timeZone || config.timeZone;
export const getUserToday = (user, now = new Date()) => getToday(now, zoneOf(user));

// A name such as Europe/London that this computer knows. An offset such as +05:30 is not one.
export function isTimeZone(name) {
  if (typeof name !== 'string' || !/^[A-Za-z][\w+/-]{0,63}$/.test(name)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

// The hour of the day, 0 to 23, for the greeting. h23: midnight is 0 and never 24.
export function getHour(now = new Date(), timeZone = config.timeZone) {
  const format = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', hourCycle: 'h23' });
  return Number(format.format(now));
}

export function getPreviousMonthStart(date) {
  const [year, month] = date.split('-').map(Number);
  // Date.UTC counts months from 0, so the previous month is month - 2. January becomes December.
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10);
}

function getPreviousMonthEnd(date) {
  const [year, month] = date.split('-').map(Number);
  // Day 0 of a month is the last day of the month before it.
  return new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
}

// The type is the report's name in the web address.
export function getReportRange(type, date) {
  if (type === 'daily') return { from: date, to: date };
  if (type === 'month-to-date') return { from: `${date.slice(0, 7)}-01`, to: date };
  // Monthly is the whole month before the selected date.
  return { from: getPreviousMonthStart(date), to: getPreviousMonthEnd(date) };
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

// The most days that one question about a journey may cover.
export const MOST_DAYS = 92;
const DAY = 24 * 60 * 60 * 1000;

const addDays = (date, days) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

// The range of days in the query of a page. Without one, the last 30 days up to today.
export function readRange({ from, to }, today = getToday()) {
  const last = to ?? today;
  checkDate(last, today);
  const first = from ?? addDays(last, -29);
  checkDate(first, today);
  check(first <= last, 'from', 'The first day must not be after the last day.');
  check(first > addDays(last, -MOST_DAYS), 'from', `Please choose ${MOST_DAYS} days or fewer.`);
  return { from: first, to: last };
}
