import { pool } from '../db.js';
import { getReportRange } from '../utils/dates.js';
import { listReadings } from './readings.js';

async function getSummary(userId, { from, to }) {
  const { rows } = await pool.query(
    `SELECT MAX(value) AS highest, MIN(value) AS lowest,
       ROUND(AVG(value), 1) AS average, COUNT(*) AS count
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );
  const { highest, lowest, average, count } = rows[0];
  return {
    highest,
    lowest,
    // pg returns the average and the count as text. Without readings the average is null,
    // and Number(null) would turn it into 0.
    average: average === null ? null : Number(average),
    count: Number(count),
  };
}

export async function getReport(userId, type, date) {
  const range = getReportRange(type, date);
  const report = { ...range, ...(await getSummary(userId, range)) };
  if (type === 'daily') {
    report.readings = await listReadings(userId, date);
  }
  return report;
}
