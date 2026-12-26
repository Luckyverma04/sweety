import { addDays, getMonth, isRealDate } from './dates.js';

// The type is the report's name in the web address, here and in the API.
export const REPORTS = [
  { type: 'daily', label: 'Daily', covers: 'Every reading of the selected date.' },
  {
    type: 'month-to-date',
    label: 'Month-to-date',
    covers: 'From the 1st of the month to the selected date.',
  },
  { type: 'monthly', label: 'Monthly', covers: 'The whole month before the selected date.' },
];

// The days that a report of the date covers, to show before it is asked for. Nothing for text that
// is not a date. The server works out the range of the report itself.
export function getCoveredDays(type, date) {
  if (!isRealDate(date)) return null;
  const { from } = getMonth(date);
  if (type === 'daily') return { from: date, to: date };
  if (type === 'month-to-date') return { from, to: date };
  return getMonth(addDays(from, -1));
}
