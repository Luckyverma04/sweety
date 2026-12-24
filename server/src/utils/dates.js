import { config } from '../config.js';

export function getToday(now = new Date(), timeZone = config.timeZone) {
  // The en-CA format is YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
}

export function getPreviousMonthStart(date) {
  const [year, month] = date.split('-').map(Number);
  // Date.UTC counts months from 0, so the previous month is month - 2. January becomes December.
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10);
}
