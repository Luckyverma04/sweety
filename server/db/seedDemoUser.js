import bcrypt from 'bcrypt';
import { pool } from '../src/db.js';
import { BCRYPT_COST } from '../src/services/users.js';
import { getPreviousMonthStart } from '../src/utils/dates.js';

export const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@example.com',
  password: 'demo-password',
};

const SLOT_VALUES = {
  morning_fasting: 95,
  after_breakfast: 140,
  after_lunch: 130,
  after_dinner: 135,
};
const SLOTS_FILLED_TODAY = ['morning_fasting', 'after_breakfast'];

// Added to every slot value, repeating every 5 days, so a report can be checked by hand.
const DAILY_CHANGES = [0, 6, -4, 10, -2];

function getNextDate(date) {
  const day = new Date(date); // YYYY-MM-DD is read as UTC
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

function buildDayReadings(date, slots) {
  const dayOfMonth = Number(date.slice(8));
  const change = DAILY_CHANGES[(dayOfMonth - 1) % DAILY_CHANGES.length];
  return slots.map((slot) => ({ date, slot, value: SLOT_VALUES[slot] + change }));
}

export function buildDemoReadings(today) {
  const readings = [];
  for (let date = getPreviousMonthStart(today); date <= today; date = getNextDate(date)) {
    const slots = date === today ? SLOTS_FILLED_TODAY : Object.keys(SLOT_VALUES);
    readings.push(...buildDayReadings(date, slots));
  }
  return readings;
}

async function replaceDemoUser(client, passwordHash, readings) {
  // The cascade removes the old demo user's readings and nobody else's.
  await client.query('DELETE FROM users WHERE email = $1', [DEMO_USER.email]);
  const { rows } = await client.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [DEMO_USER.name, DEMO_USER.email, passwordHash]
  );
  for (const { date, slot, value } of readings) {
    await client.query(
      'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
      [rows[0].id, date, slot, value]
    );
  }
}

export async function seedDemoUser(today) {
  const readings = buildDemoReadings(today);
  const passwordHash = await bcrypt.hash(DEMO_USER.password, BCRYPT_COST);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await replaceDemoUser(client, passwordHash, readings);
    await client.query('COMMIT');
    client.release();
  } catch (error) {
    // Closing the connection undoes the transaction, also when the database no longer answers. With
    // the error, the pool closes it and does not use it again.
    client.release(error);
    throw error;
  }
  return readings.length;
}
