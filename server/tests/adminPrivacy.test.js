import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { adminRouter } from '../src/routes/admin.js';
import { flush } from '../src/services/record.js';
import { logInAs } from './helpers.js';
import { codeNow, makeOwner, openConsole, OWNER } from './ownerHelpers.js';

// The owner sees what people did, never what they measured.
const VALUES = [587, 588];

let owner;
let ann;
let room;
let annId;

beforeEach(async () => {
  owner = await makeOwner();
  ann = await logInAs('ann');
  await ann.put('/api/auth/usage').send({ share: true, version: 3 });
  await ann.post('/api/readings').send({ date: '1999-03-04', slot: 'after_lunch', value: VALUES[0] });
  await ann.post('/api/readings').send({ date: '1999-03-04', slot: 'after_dinner', value: VALUES[1] });
  await ann.get('/api/reports/daily?date=1999-03-04');
  await ann.post('/api/events').send({ name: 'page_viewed', detail: 'readings' });
  await request(app).post('/api/auth/login').send({ email: 'ann@example.com', password: 'wrong-one' });
  await ann
    .post('/api/feedback')
    .send({ topic: 'problem', message: `My value was ${VALUES[0]} on 1999-03-04` });
  await flush();
  room = await openConsole(owner);
  const { rows } = await pool.query("SELECT id FROM users WHERE name = 'ann'");
  annId = rows[0].id;
});

async function everyAnswer() {
  const { rows } = await pool.query('SELECT login_id FROM logins WHERE user_id = $1', [annId]);
  const feedback = await pool.query('SELECT id FROM feedback');
  const ids = { users: annId, sessions: rows[0].login_id, feedback: feedback.rows[0].id };
  const answers = [];
  for (const layer of adminRouter.stack.filter((entry) => entry.route)) {
    const { path, methods } = layer.route;
    const address = `/api/admin${path.replace(':id', ids[path.split('/')[1]])}`;
    for (const method of Object.keys(methods)) {
      // Opening and locking are covered elsewhere. show-email gives the address on purpose.
      if (['/login', '/logout'].includes(path) || path.endsWith('show-email')) continue;
      const body = { code: codeNow(owner, 1), done: true };
      const response = await room[method](address).send(body);
      answers.push({ address, status: response.status, text: response.text });
    }
  }
  return answers;
}

test('no admin address reads the table of readings', async () => {
  await pool.query('ALTER TABLE readings RENAME TO readings_away');

  try {
    const answers = await everyAnswer();
    expect(answers.length).toBeGreaterThanOrEqual(10);
    expect(answers.filter((answer) => answer.status >= 500)).toEqual([]);
  } finally {
    await pool.query('ALTER TABLE readings_away RENAME TO readings');
  }
});

// Times, ids of logins and hashes are random digits, which could hold any number by chance.
function withoutNoise(text) {
  return text
    .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '')
    .replace(/[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}/g, '');
}

async function everyRow() {
  const tables = [
    'events',
    'email_log',
    'request_stats',
    'server_errors',
    'app_settings',
    'feedback',
    'logins',
    'audit_log',
    'owner_login',
    'owner_sessions',
    'cancelled_logins',
  ];
  let text = '';
  for (const table of tables) {
    const { rows } = await pool.query(`SELECT * FROM ${table}`);
    const hidden = ['totp_secret', 'recovery_hashes', 'token_hash', 'last_step'];
    text += JSON.stringify(rows, (key, value) => (hidden.includes(key) ? undefined : value));
  }
  return text;
}

test('nothing from a diary, and no secret, is in any admin answer or new table', async () => {
  const answers = await everyAnswer();
  const text = withoutNoise(answers.map((answer) => answer.text).join('') + (await everyRow()));
  const { rows } = await pool.query('SELECT password_hash FROM users');

  const secrets = [
    ...VALUES.map(String),
    '1999',
    'after_lunch',
    'after_dinner',
    'password_hash',
    ...rows.map((row) => row.password_hash),
    'ann@example.com',
    OWNER.email,
    OWNER.password,
    'token=',
    'owner=',
  ];
  expect(secrets.filter((secret) => text.includes(secret))).toEqual([]);
  // The events are there to be looked at: a login, readings added, a report and a page.
  for (const name of ['logged_in', 'reading_added', 'report_viewed', 'page_viewed']) {
    expect(text).toContain(name);
  }
  expect(text).toContain('an•••@example.com');
});
