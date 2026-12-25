// npm run owner: makes, changes or removes the one owner. Everything is asked, so that no secret is
// in a file or in the shell's history. The website has no way to do any of this.
import { openPrompt } from '../src/utils/ask.js';
import { chooseDatabase } from './chooseDatabase.js';

// PostgreSQL's codes for a column or a table that does not exist.
const OLD_TABLES = ['42703', '42P01'];

async function run(io) {
  await chooseDatabase(io, process.env);
  // Imported only now, because config.js reads the two values when it is loaded.
  const { Client } = await import('pg');
  const { config } = await import('../src/config.js');
  const { host, database } = new Client({ connectionString: config.databaseUrl });
  const answer = await io.ask(`Database "${database}" on ${host}. Continue? (yes/no) `);
  if (answer.trim().toLowerCase() !== 'yes') return io.say('Stopped. Nothing was saved.');

  const { pool } = await import('../src/db.js');
  const { runOwnerDialog } = await import('./ownerDialog.js');
  try {
    await runOwnerDialog(io);
  } finally {
    await pool.end();
  }
}

if (process.argv.length > 2) {
  process.stderr.write('This command takes no arguments. It asks for everything.\n');
  process.exit(1);
}
if (!process.stdin.isTTY) {
  process.stderr.write('Run this command yourself in a terminal: it needs a keyboard.\n');
  process.exit(1);
}

const io = openPrompt();
try {
  await run(io);
} catch (error) {
  // Only the message: an error of PostgreSQL can also hold the row, with its password hash.
  const isOld = OLD_TABLES.includes(error.code);
  io.say(isOld ? 'The tables are old. Run npm run db:setup first.' : error.message);
  process.exitCode = 1;
} finally {
  io.close();
}
