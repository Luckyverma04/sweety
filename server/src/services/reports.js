import { pool } from '../db.js';
import { getReportRange } from '../utils/dates.js';
import { SLOTS } from '../utils/slots.js';

export async function getReport(userId, type, date) {
  const range = getReportRange(type, date);
  // One statement, so the numbers and the list are from the same moment. With two, a reading saved
  // in between would be in only one of them. Without readings, the three numbers are null.
  const { rows } = await pool.query(
    `SELECT MAX(value) AS highest, MIN(value) AS lowest,
       ROUND(AVG(value), 1)::float8 AS average, COUNT(*)::int AS count,
       COALESCE(
         json_agg(json_build_object('id', id, 'date', reading_date, 'slot', slot, 'value', value)
           ORDER BY reading_date DESC, array_position($4::text[], slot::text)), '[]') AS readings
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, range.from, range.to, SLOTS]
  );
  return { ...range, ...rows[0] };
}
