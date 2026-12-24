import { SLOT_LABELS } from './slots.js';

// Saves the readings of a report as a file that a spreadsheet can open. No value needs quotes:
// they are dates, slot names and numbers.
export function downloadCsv({ from, to, readings }) {
  const lines = readings.map(({ date, slot, value }) => `${date},${SLOT_LABELS[slot]},${value}`);
  const text = ['Date,Slot,Value (mg/dl)', ...lines].join('\r\n');

  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  link.download = `sweety-${from}-to-${to}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
