import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import SlotBreakdown from '../src/components/SlotBreakdown.jsx';

const reading = (id, date, slot, value) => ({ id, date, slot, value });

test('gives each time of day its own count, lowest, highest and average', () => {
  render(
    <SlotBreakdown
      readings={[
        reading(1, '2026-12-01', 'morning_fasting', 90),
        reading(2, '2026-12-02', 'morning_fasting', 101),
        reading(3, '2026-12-03', 'morning_fasting', 101),
        reading(4, '2026-12-01', 'after_breakfast', 150),
        reading(5, '2026-12-01', 'after_dinner', 200),
        reading(6, '2026-12-02', 'after_dinner', 130),
      ]}
    />
  );

  const rows = screen.getAllByRole('listitem').map((row) => row.textContent);
  expect(rows).toEqual([
    'Morning (fasting)3 readings, 90 to 10197.3average',
    'After breakfast1 reading150.0average',
    // A time of day without readings has no number, and never 0.
    'After lunchNo readings–no average',
    'After dinner2 readings, 130 to 200165.0average',
  ]);
});
