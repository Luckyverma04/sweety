import { HttpError } from './httpError.js';

export const PAGE_SIZE = 50;

// One row more than a page is read, to know if there is a next one.
export function toPage(rows, name) {
  return { [name]: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

// An id from an address. Anything else is nobody, and never reaches the database.
export function readUserId(value) {
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new HttpError(404, 'This person does not exist.');
  return Number(value);
}

export function readSessionId(value) {
  if (!/^[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) {
    throw new HttpError(404, 'This session does not exist.');
  }
  return value;
}

export function readFeedbackId(value) {
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new HttpError(404, 'This message does not exist.');
  return Number(value);
}

// A whole number from the query, such as ?skip=50. A wrong one counts as missing.
export function readCount(value, otherwise = 0) {
  return /^\d{1,9}$/.test(value) ? Number(value) : otherwise;
}

// PostgreSQL refuses text with a \0 in it.
export function readText(value) {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim().slice(0, 255) : '';
}

export const PERIODS = [7, 30, 90];

// The days a page counts, today included. A wrong number counts as missing.
export function readDays(value) {
  const days = Number(value);
  return PERIODS.includes(days) ? days : 30;
}

// The start of a period, in SQL. $1 is the time zone of the app, $2 the number of days.
export const PERIOD_START = "date_trunc('day', now(), $1) - make_interval(days => $2::int - 1)";

// One of the words that a filter knows, or nothing for all of them.
export const readWord = (value, words) => (words.includes(value) ? value : '');
