import { listDays } from './dates.js';

// One entry for each day, such as { date: '2026-10-15', after_lunch: 130 }. A slot without a
// reading stays out of its day, so the chart has a gap there and never a 0.
export function buildDays(from, to, readings) {
  const days = listDays(from, to).map((date) => ({ date }));
  for (const { date, slot, value } of readings) {
    days.find((day) => day.date === date)[slot] = value;
  }
  return days;
}

// Round numbers from below the lowest reading to above the highest.
export function getTicks(readings) {
  const values = readings.map((reading) => reading.value);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const step = highest - lowest > 150 ? 100 : 50;
  const ticks = [Math.floor((lowest - 10) / step) * step];
  while (ticks.at(-1) < highest + 10) ticks.push(ticks.at(-1) + step);
  return ticks;
}
