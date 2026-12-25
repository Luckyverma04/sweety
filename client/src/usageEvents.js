import { sendEvent, setSharingUsage } from './api.js';

// What a page tells about its use: only words from the server's list, never an address, a date or a
// text. sendEvent() sends nothing without a yes.
const PAGES = {
  '/dashboard': 'dashboard',
  '/readings': 'readings',
  '/reports': 'report_daily',
  '/reports/daily': 'report_daily',
  '/reports/month-to-date': 'report_month_to_date',
  '/reports/monthly': 'report_monthly',
  '/privacy': 'privacy',
  '/settings': 'settings',
};

export function notePage(path) {
  const page = PAGES[path.replace(/\/$/, '')];
  if (page) sendEvent('page_viewed', page);
}

export function noteTheme(theme) {
  sendEvent('theme_changed', theme);
}

// That the form was opened, or closed without saving. Never its date, its slot or what was typed.
export function noteReadingForm(change) {
  sendEvent(`reading_form_${change}`);
}

export function noteExport(reportType) {
  sendEvent('csv_exported', reportType.replace(/-/g, '_'));
}

// How long the app took from the address bar to knowing who is logged in, in three words. It runs
// before the page has drawn, so it sets the yes itself.
export function noteAppOpened({ usage }) {
  setSharingUsage(usage === 'on');
  const took = performance.now();
  let speed = 'slower';
  if (took < 5000) speed = 'under_five_seconds';
  if (took < 2000) speed = 'under_two_seconds';
  sendEvent('app_opened', speed);
}

const ERRORS = {
  TypeError: 'type_error',
  ReferenceError: 'reference_error',
  RangeError: 'range_error',
};

// Only the kind of an error, never its message, which can hold what was typed. Each kind once for
// every load of the page.
export function watchErrors(target) {
  const sent = new Set();
  function note(error) {
    const kind = ERRORS[error?.name] ?? 'other';
    if (sent.has(kind)) return;
    sent.add(kind);
    sendEvent('page_error', kind);
  }
  target.addEventListener('error', (event) => note(event.error));
  target.addEventListener('unhandledrejection', (event) => note(event.reason));
}
