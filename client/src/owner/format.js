// Dates and words of the console. Times are those of the app's time zone, which the server names.
const format = (value, timeZone, options) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(new Date(value));

export const formatTime = (value, timeZone) =>
  format(value, timeZone, { hour: '2-digit', minute: '2-digit' });

export const formatDate = (value, timeZone) =>
  format(value, timeZone, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatWhen = (value, timeZone) =>
  `${formatDate(value, timeZone)}, ${formatTime(value, timeZone)}`;
