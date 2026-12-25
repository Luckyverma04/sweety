// Dates and words of the console. Times are those of the app's time zone, which the server names.
const format = (value, timeZone, options) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(new Date(value));

export const formatTime = (value, timeZone) =>
  format(value, timeZone, { hour: '2-digit', minute: '2-digit' });

export const formatDate = (value, timeZone) =>
  format(value, timeZone, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatWhen = (value, timeZone) =>
  `${formatDate(value, timeZone)}, ${formatTime(value, timeZone)}`;

const BROWSERS = {
  chrome: 'Chrome',
  edge: 'Edge',
  firefox: 'Firefox',
  safari: 'Safari',
  samsung: 'Samsung Internet',
  other: 'Another browser',
};
const SYSTEMS = {
  windows: 'Windows',
  macos: 'macOS',
  android: 'Android',
  ios: 'iOS',
  linux: 'Linux',
  other: 'another system',
};

export const describeDevice = ({ browser, system, device }) =>
  `${BROWSERS[browser]} on ${SYSTEMS[system]}, ${device}`;

// "Today", "Yesterday" or the date.
export function formatDayName(value, timeZone, now = Date.now()) {
  const day = formatDate(value, timeZone);
  if (day === formatDate(now, timeZone)) return 'Today';
  return day === formatDate(now - 24 * 60 * 60 * 1000, timeZone) ? 'Yesterday' : day;
}
