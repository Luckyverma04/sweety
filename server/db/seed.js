import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { getToday } from '../src/utils/dates.js';
import { checkDemoSeed } from './checkDemoSeed.js';
import { DEMO_USER, seedDemoUser } from './seedDemoUser.js';

checkDemoSeed(config);

try {
  const today = getToday();
  const count = await seedDemoUser(today);
  process.stdout.write(
    `Added ${DEMO_USER.name} with ${count} readings, up to ${today}.\n` +
      `Log in with ${DEMO_USER.email} and the password ${DEMO_USER.password}\n`
  );
} finally {
  await pool.end();
}
