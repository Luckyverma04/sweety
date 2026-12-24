import { pool } from '../src/db.js';
import { getToday } from '../src/utils/dates.js';
import { DEMO_USER, seedDemoUser } from './seedDemoUser.js';

try {
  const today = getToday();
  const count = await seedDemoUser(today);
  process.stdout.write(`Added ${DEMO_USER.name} with ${count} readings, up to ${today}.\n`);
} finally {
  await pool.end();
}
