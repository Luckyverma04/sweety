const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// 2026-10-15 becomes 15 Oct. It only moves text around, because a JavaScript Date
// can land on the day before in some time zones.
export function formatDay(date) {
  const [, month, day] = date.split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]}`;
}

// 2026-10-15 becomes 15 Oct 2026.
export function formatDate(date) {
  return `${formatDay(date)} ${date.slice(0, 4)}`;
}

// 1 Sep 2026 – 30 Sep 2026, or only one date when both are the same day.
export function formatRange(from, to) {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}
