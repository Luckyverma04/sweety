const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Dates are YYYY-MM-DD text everywhere. The few places that need a Date read the text as UTC and
// answer in UTC, so the time zone of the computer cannot move a day.

// 2026-10-15 becomes 15 Oct.
export function formatDay(date) {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1].slice(0, 3)}`;
}

// 2026-10-15 becomes 15 Oct 2026.
export function formatDate(date) {
  return `${formatDay(date)} ${date.slice(0, 4)}`;
}

// 2026-10-15 becomes Thursday, 15 October 2026.
export function formatFullDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(date).getUTCDay()];
  return `${weekday}, ${day} ${MONTHS[month - 1]} ${year}`;
}

// 2026-10-15 becomes October 2026.
export function formatMonth(date) {
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}

// 1 Sep 2026 – 30 Sep 2026, or only one date when both are the same day.
export function formatRange(from, to) {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

// The date some days later, or earlier when count is below 0. Text that is not a date, such as
// ?date=abc, comes back as it is, so that the server can say what is wrong with it.
export function addDays(date, count) {
  const day = new Date(date);
  if (Number.isNaN(day.getTime())) return date;
  day.setUTCDate(day.getUTCDate() + count);
  return day.toISOString().slice(0, 10);
}

// Every date from the first to the last, both included.
export function listDays(from, to) {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

// The first and the last day of the date's month.
export function getMonth(date) {
  const [year, month] = date.split('-').map(Number);
  const from = `${date.slice(0, 7)}-01`;
  // Day 0 of the next month is the last day of this one. Date.UTC counts months from 0.
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from, to: `${date.slice(0, 7)}-${lastDay}` };
}
