import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { cleanUp } from '../src/services/cleanUp.js';
import { removeOwner } from '../src/services/ownerAccount.js';
import { logInAs } from './helpers.js';
import { logInOwner, makeOwner, openConsole } from './ownerHelpers.js';

let owner;
let ann;

beforeEach(async () => {
  owner = await makeOwner();
  ann = await logInAs('ann');
});

const send = (agent, message = 'The calendar is hard to read', topic = 'problem') =>
  agent.post('/api/feedback').send({ topic, message });

async function readAll() {
  const { rows } = await pool.query('SELECT message FROM feedback ORDER BY id');
  return rows.map((row) => row.message);
}

test('stores a message with every number replaced, in any script', async () => {
  const response = await send(ann, ' It said 120, then १२० and ½, on 2026-07-25. ');

  expect(response.status).toBe(204);
  expect(await readAll()).toEqual(['It said #, then # and #, on #-#-#.']);
});

test('the table itself takes no digits', async () => {
  const insert = pool.query(
    "INSERT INTO feedback (user_id, topic, message) SELECT id, 'idea', 'at 120' FROM users"
  );

  await expect(insert).rejects.toThrow('violates check constraint');
});

test.each([
  ['no topic', { message: 'Hello' }, 'topic', 'Please choose a topic.'],
  ['no message', { topic: 'idea', message: '   ' }, 'message', 'Please write a message.'],
  ['a number', { topic: 'idea', message: 5 }, 'message', 'Please write a message.'],
  [
    'a long message',
    { topic: 'idea', message: 'x'.repeat(1001) },
    'message',
    'Message must be 1,000 characters or fewer.',
  ],
])('refuses %s', async (what, body, field, message) => {
  const response = await ann.post('/api/feedback').send(body);

  expect([response.status, response.body.error]).toEqual([400, { field, message }]);
  expect(await readAll()).toEqual([]);
});

test('takes 5 messages a day from one person, also all at once', async () => {
  const answers = await Promise.all(Array.from({ length: 8 }, () => send(ann)));

  expect(answers.map((answer) => answer.status).sort()).toEqual([
    204, 204, 204, 204, 204, 429, 429, 429,
  ]);
  expect(await readAll()).toHaveLength(5);
  expect((await send(await logInAs('ben'))).status).toBe(204);
});

test('is there only for users of a server with an owner, while it is switched on', async () => {
  const canSend = async (agent) => (await agent.get('/api/auth/me')).body.canSendFeedback;
  expect(await canSend(ann)).toBe(true);
  expect((await send(request(app))).status).toBe(401);
  const asOwner = await logInOwner();
  expect(await canSend(asOwner)).toBeUndefined();
  expect((await send(asOwner)).status).toBe(404);

  await pool.query(`INSERT INTO app_settings VALUES ('feedbackForm', 'false')`);
  expect(await canSend(ann)).toBeUndefined();
  expect((await send(ann)).status).toBe(404);

  await pool.query('DELETE FROM app_settings');
  await removeOwner(owner.id);
  expect(await canSend(ann)).toBeUndefined();
  expect((await send(ann)).status).toBe(404);
});

test('the owner reads the messages and marks them as done, which is written down', async () => {
  await send(ann, 'First');
  await send(ann, 'Second', 'idea');
  const room = await openConsole(owner);
  const get = async (query = '') => (await room.get(`/api/admin/feedback${query}`)).body;
  const first = (await get()).messages.at(-1);

  expect((await room.put(`/api/admin/feedback/${first.id}`).send({ done: true })).status).toBe(204);

  expect((await get('?status=open')).messages.map((row) => row.message)).toEqual(['Second']);
  expect(await get()).toMatchObject({ open: 1, hasMore: false });
  expect((await get()).messages[0]).toMatchObject({ name: 'ann', topic: 'idea', isDone: false });
  expect((await room.put('/api/admin/feedback/999999').send({ done: true })).status).toBe(404);
  expect((await room.put(`/api/admin/feedback/${first.id}`).send({})).status).toBe(400);
  const { rows } = await pool.query(
    "SELECT detail FROM audit_log WHERE action = 'feedback_marked'"
  );
  expect(rows).toEqual([{ detail: 'done' }]);
});

test('goes with the account, and after the time for account entries', async () => {
  await send(ann);
  await send(await logInAs('ben'), 'Old one');
  await pool.query("UPDATE feedback SET at = now() - interval '366 days' WHERE message = 'Old one'");

  await cleanUp();
  expect(await readAll()).toHaveLength(1);

  await ann.delete('/api/auth/account').send({ password: 'long-enough' });
  expect(await readAll()).toEqual([]);
});
