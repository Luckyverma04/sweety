// The words of the console for each event and for what else it says.
const NAMES = {
  registered: 'Made an account',
  email_verified: 'Confirmed the email address',
  logged_in: 'Logged in',
  login_failed: 'A login failed',
  logged_out: 'Logged out',
  code_refused: 'A code was refused',
  password_changed: 'Changed the password',
  limit_reached: 'Reached a limit',
  account_deleted: 'An account was deleted',
  reading_added: 'Added a reading',
  reading_changed: 'Changed a reading',
  reading_deleted: 'Deleted a reading',
  report_viewed: 'Opened a report',
  page_viewed: 'Opened a page',
  csv_exported: 'Saved a report as a file',
  page_error: 'A page had an error',
  app_opened: 'Opened the app',
  feedback_sent: 'Sent a message',
  reminder_read: 'Marked a reminder as read',
  reminder_dismissed: 'Dismissed a reminder',
  reminder_snoozed: 'Put off a reminder',
  reminders_turned_on: 'Turned reminders on',
  reminders_turned_off: 'Turned reminders off',
  theme_changed: 'Changed the theme',
  reading_form_opened: 'Opened the reading form',
  reading_form_closed: 'Closed the form without saving',
};

const DETAILS = {
  register: 'When registering',
  reset_password: 'For a new password',
  console: 'At the Control Center',
  login: 'Logins',
  registration: 'Registrations',
  daily: 'Daily',
  month_to_date: 'Month to date',
  monthly: 'Monthly',
  dashboard: 'Dashboard',
  readings: 'Readings',
  report_daily: 'Daily report',
  report_month_to_date: 'Month to date report',
  report_monthly: 'Monthly report',
  privacy: 'Privacy',
  settings: 'Settings',
  light: 'Light',
  dark: 'Dark',
  system: 'Same as device',
  type_error: 'TypeError',
  reference_error: 'ReferenceError',
  range_error: 'RangeError',
  other: 'Another kind',
  under_two_seconds: 'In under 2 seconds',
  under_five_seconds: 'In under 5 seconds',
  slower: 'In 5 seconds or more',
};

export const describeEvent = (name) => NAMES[name] ?? name;
export const describeDetail = (detail) => (detail ? (DETAILS[detail] ?? detail) : '');

// Trouble is shown in the colour of danger, and its words say what it is.
export const isTrouble = (name) => ['page_error', 'login_failed', 'limit_reached'].includes(name);
