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
