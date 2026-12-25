// Count, lowest, highest and average of some readings, the way the server works out a report: the
// average has 1 decimal and a half goes up. Without readings, the three numbers are null.
export function summarize(readings) {
  const values = readings.map((reading) => reading.value);
  const count = values.length;
  if (count === 0) return { count, lowest: null, highest: null, average: null };
  const sum = values.reduce((total, value) => total + value, 0);
  return {
    count,
    lowest: Math.min(...values),
    highest: Math.max(...values),
    // Times 10 before the division, so that a half stays exactly a half.
    average: Math.round((sum * 10) / count) / 10,
  };
}
