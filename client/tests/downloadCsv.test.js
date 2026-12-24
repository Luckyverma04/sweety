import { expect, test, vi } from 'vitest';
import { downloadCsv } from '../src/downloadCsv.js';

// The Blob of jsdom has no text().
function readText(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blob);
  });
}

test('saves one line for each reading under a heading', async () => {
  // jsdom has no address for a file and no download, so the test catches both.
  let file;
  let name;
  URL.createObjectURL = vi.fn((blob) => {
    file = blob;
    return 'blob:test';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    name = this.download;
  });

  downloadCsv({
    from: '2026-10-01',
    to: '2026-10-02',
    readings: [
      { date: '2026-10-02', slot: 'morning_fasting', value: 95 },
      { date: '2026-10-01', slot: 'after_dinner', value: 135 },
    ],
  });

  expect(name).toBe('sweety-2026-10-01-to-2026-10-02.csv');
  expect(file.type).toBe('text/csv');
  expect(await readText(file)).toBe(
    'Date,Slot,Value (mg/dl)\r\n2026-10-02,Morning (fasting),95\r\n2026-10-01,After dinner,135'
  );
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
});
