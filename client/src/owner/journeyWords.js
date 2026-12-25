// The words of the Journey tab. null from the server means that nothing was seen, which is not the
// same as that it did not happen.
export const NOT_OBSERVED = 'Not observed';

export const observed = (count, words = String(count)) => (count === null ? NOT_OBSERVED : words);

export const countOf = (count, one) => `${count} ${count === 1 ? one : `${one}s`}`;

// Where a thing comes from. Estimates say so beside the number.
export const SOURCES = { confirmed: 'Confirmed', browser: 'Reported by the browser' };

export const FEATURES = {
  reading_form: 'Reading form',
  reading_delete: 'Deleting a reading',
  reports: 'Reports',
  csv_export: 'Saving a report as a file',
  feedback: 'Feedback',
  theme: 'Theme',
};

// Why usage is not added for this person at the moment.
export function describeCollection({ answer, isCollected }) {
  if (isCollected) return null;
  if (answer === 'no') return 'This person said no to counting, so usage is not collected.';
  if (answer === 'not asked') {
    return 'This person has not answered the question about counting, so usage is not collected.';
  }
  if (answer === 'asked again') {
    return (
      'This person has not said yes to what is counted now, so usage is not collected. Usage ' +
      'that is shown was counted before.'
    );
  }
  return 'Counting is switched off, so usage is not collected.';
}
