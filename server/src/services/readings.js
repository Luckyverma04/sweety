import { DEADLOCK, pool, UNIQUE_VIOLATION } from '../db.js';
import { HttpError } from '../utils/httpError.js';
import { SLOT_LABELS, SLOTS } from '../utils/slots.js';

const MAX_READINGS_PER_DAY = 4;
// The largest INTEGER in PostgreSQL. A larger id would be an error, not an empty result.
const MAX_ID = 2147483647;

function duplicateSlotError(slot) {
  const label = SLOT_LABELS[slot];
  const article = label.startsWith('A') ? 'an' : 'a';
  return new HttpError(409, `You already have ${article} ${label} reading for this date.`, 'slot');
}

function isPossibleId(id) {
  return /^\d+$/.test(id) && Number(id) <= MAX_ID;
}

function checkFound(isFound) {
  if (!isFound) throw new HttpError(404, 'This reading does not exist.');
}

// Lists one day, or every day from "from" to "to". Without dates, lists every reading of the user.
export async function listReadings(userId, from, to = from) {
  const { rows } = await pool.query(
    `SELECT id, reading_date AS date, slot, value FROM readings
     WHERE user_id = $1 AND ($2::date IS NULL OR reading_date BETWEEN $2 AND $3)
     ORDER BY reading_date DESC, array_position($4::text[], slot::text)`,
    [userId, from, to, SLOTS]
  );
  return rows;
}

// The last day that a person may look at. After a move west, a reading that they saved can have a
// date that is still to come where they are now.
export async function readLastDay(userId, today) {
  const { rows } = await pool.query(
    'SELECT max(reading_date) AS last FROM readings WHERE user_id = $1',
    [userId]
  );
  return rows[0].last > today ? rows[0].last : today;
}

// The same, but it asks the database only when one of the dates is after today.
export async function findLastDay(userId, today, dates) {
  return dates.some((date) => date > today) ? readLastDay(userId, today) : today;
}

// ownId is the reading being edited, which does not count against itself.
async function checkDay(userId, { date, slot }, ownId) {
  const readings = await listReadings(userId, date);
  const others = readings.filter((reading) => reading.id !== ownId);
  if (others.length >= MAX_READINGS_PER_DAY) {
    throw new HttpError(409, 'You can add only 4 readings per day.', 'date');
  }
  if (others.some((reading) => reading.slot === slot)) {
    throw duplicateSlotError(slot);
  }
}

async function saveReading(sql, params, slot) {
  try {
    const { rows } = await pool.query(sql, params);
    return rows[0];
  } catch (error) {
    // Two requests at the same moment can both pass checkDay. The database stops the second one,
    // with a duplicate, or with a deadlock when the two wait for each other's slot.
    if (error.code === UNIQUE_VIOLATION || error.code === DEADLOCK) throw duplicateSlotError(slot);
    throw error;
  }
}

export async function addReading(userId, { date, slot, value }) {
  await checkDay(userId, { date, slot });
  return saveReading(
    `INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)
     RETURNING id, reading_date AS date, slot, value`,
    [userId, date, slot, value],
    slot
  );
}

// Another user's reading looks the same as a missing one.
export async function findReading(userId, id) {
  checkFound(isPossibleId(id));
  const { rows } = await pool.query(
    'SELECT id, reading_date AS date, slot, value FROM readings WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  checkFound(rows[0]);
  return rows[0];
}

export async function updateReading(userId, id, { date, slot, value }) {
  await checkDay(userId, { date, slot }, id);
  const reading = await saveReading(
    `UPDATE readings SET reading_date = $3, slot = $4, value = $5, updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING id, reading_date AS date, slot, value`,
    [id, userId, date, slot, value],
    slot
  );
  // It can be deleted between findReading and here.
  checkFound(reading);
  return reading;
}

export async function deleteReading(userId, id) {
  checkFound(isPossibleId(id));
  const { rowCount } = await pool.query(
    'DELETE FROM readings WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  checkFound(rowCount === 1);
}
