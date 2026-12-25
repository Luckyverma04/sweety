// What the owner can set. Each one does something that the server checks. A setting with no row in
// the table has its standard value. No security switch is here: those are set on the server.
const onOff = (standard) => ({ standard, isValid: (value) => typeof value === 'boolean' });
const oneOf = (standard, values) => ({ standard, isValid: (value) => values.includes(value) });

export const MESSAGE_LENGTH = 200;

export const SETTINGS = {
  registrationOpen: onOff(true),
  countUsage: onOff(true),
  feedbackForm: onOff(true),
  csvExport: onOff(true),
  // A line under the header for everyone, as plain text.
  message: {
    standard: '',
    isValid: (value) =>
      typeof value === 'string' && value.length <= MESSAGE_LENGTH && !value.includes('\0'),
  },
  usageDays: oneOf(90, [30, 90, 180]),
  accountDays: oneOf(365, [180, 365]),
};

const STANDARDS = Object.fromEntries(
  Object.entries(SETTINGS).map(([name, { standard }]) => [name, standard])
);

export function withStandards(stored) {
  return { ...STANDARDS, ...stored };
}
