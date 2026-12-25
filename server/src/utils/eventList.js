// Every event that can be stored. kind 'account' is kept for security once there is an owner,
// 'usage' only for people who said yes. details lists what else it may say, and fromBrowser marks
// the only ones that a page may send.
const usage = (details, fromBrowser = false) => ({ kind: 'usage', details, fromBrowser });
const account = (details) => ({ kind: 'account', details, fromBrowser: false });

const REPORTS = ['daily', 'month_to_date', 'monthly'];

export const EVENTS = {
  registered: account(),
  email_verified: account(),
  logged_in: account(),
  login_failed: account(),
  logged_out: account(),
  code_refused: account(['register', 'reset_password', 'console']),
  password_changed: account(),
  limit_reached: account(['login', 'registration']),
  account_deleted: account(),
  reading_added: usage(),
  reading_changed: usage(),
  reading_deleted: usage(),
  feedback_sent: usage(),
  reminder_opened: usage(),
  reminder_dismissed: usage(),
  reminder_snoozed: usage(),
  reminders_turned_on: usage(),
  reminders_turned_off: usage(),
  report_viewed: usage(REPORTS),
  page_viewed: usage(
    ['dashboard', 'readings', ...REPORTS.map((report) => `report_${report}`), 'privacy', 'settings'],
    true
  ),
  theme_changed: usage(['light', 'dark', 'system'], true),
  // closed means closed without saving.
  reading_form_opened: usage(undefined, true),
  reading_form_closed: usage(undefined, true),
  csv_exported: usage(REPORTS, true),
  page_error: usage(['type_error', 'reference_error', 'range_error', 'other'], true),
  app_opened: usage(['under_two_seconds', 'under_five_seconds', 'slower'], true),
};
