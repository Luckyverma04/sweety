// Each setting with its name and what it does.
export const SWITCHES = [
  ['registrationOpen', 'New accounts', 'Closed: nobody can register.'],
  ['countUsage', 'Usage counting', 'Off: nothing about use is stored, and nobody is asked.'],
  ['feedbackForm', 'Feedback form', 'Off: the form is hidden and takes no messages.'],
  [
    'csvExport',
    'Save as CSV',
    'Off: the button is hidden. The file is made in the browser, so this only hides it.',
  ],
];

export const PERIOD_SETTINGS = [
  ['usageDays', 'Keep use, request numbers and email notes', [30, 90, 180]],
  ['accountDays', 'Keep security entries and feedback', [180, 365]],
];

export const SETTING_NAMES = Object.fromEntries(
  [...SWITCHES, ...PERIOD_SETTINGS, ['message', 'Message to all users']].map(([key, name]) => [
    key,
    name,
  ])
);
