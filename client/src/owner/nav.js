// The pages of the console, as the rail and the phone menu list them.
export const NAV = [
  { pages: [{ to: '/owner', label: 'Overview' }] },
  {
    group: 'People',
    pages: [
      { to: '/owner/users', label: 'Users' },
      { to: '/owner/activity', label: 'Activity' },
      { to: '/owner/sessions', label: 'Sessions' },
      { to: '/owner/feedback', label: 'Feedback' },
    ],
  },
  {
    group: 'Usage',
    pages: [
      { to: '/owner/website', label: 'Website' },
      { to: '/owner/features', label: 'Features' },
    ],
  },
  {
    group: 'System',
    pages: [
      { to: '/owner/emails', label: 'Emails' },
      { to: '/owner/health', label: 'Health' },
      { to: '/owner/performance', label: 'Performance' },
    ],
  },
  {
    group: 'Control',
    pages: [
      { to: '/owner/security', label: 'Security' },
      { to: '/owner/settings', label: 'Settings' },
      { to: '/owner/privacy', label: 'Privacy' },
    ],
  },
];
