import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { app } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { fakeBrevo, getCode, getEmails, sentEmails } from './fakeBrevo.js';

const ANN = { name: 'Ann', email: 'ann@example.com', password: 'long-enough' };
const STRANGER = { ...ANN, name: 'Stranger', password: 'strangers-password' };
const WRONG_LOGIN = { error: { field: null, message: 'Invalid email or password.' } };
const WRONG_CODE = {
  error: { field: 'code', message: 'This code is wrong or has expired. Check it, or send a new one.' },
};
const NOT_SENT = {
  error: { field: null, message: 'The email could not be sent. Please try again in a few minutes.' },
};

const hash = bcrypt.hash;
let log;

beforeEach(() => {
  config.isEmailOn = true;
  // The lowest cost bcrypt allows, to keep the tests fast.
  vi.spyOn(bcrypt, 'hash').mockImplementation((password) => hash.call(bcrypt, password, 4));
  sentEmails.length = 0;
  vi.stubGlobal('fetch', vi.fn(fakeBrevo));
  log = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  config.isEmailOn = false;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const post = (path, body) => request(app).post(`/api/auth/${path}`).send(body);
const register = (details = ANN) => post('register', details);
const login = (details = ANN) => post('login', details);
const verify = (code, details = ANN) => post('verify-email', { ...details, code });
const change = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');
const statuses = (responses) => responses.map((response) => response.status).sort();

async function createAccount(details = ANN) {
  await register(details);
  return verify(getCode(details.email), details);
}

async function countRows(table) {
  return (await pool.query(`SELECT 1 FROM ${table}`)).rows.length;
}

// As if a minute had gone by, so that the next email may be sent.
const letWaitEnd = () => pool.query('UPDATE email_codes SET next_email_at = now()');

test('the code from the email makes an account and logs in', async () => {
  const registered = await register();

  expect(registered.status).toBe(202);
  expect(registered.body).toEqual({ resendInSeconds: 60 });
  expect(registered.headers['set-cookie']).toBeUndefined();
  expect(await countRows('users')).toBe(0);

  const agent = request.agent(app);
  const verified = await agent
    .post('/api/auth/verify-email')
    .send({ email: ' ANN@example.com ', password: ANN.password, code: getCode(ANN.email) });

  expect(verified.status).toBe(201);
  expect(verified.body).toEqual({ user: { id: 1, name: 'Ann', email: ANN.email } });
  expect(verified.headers['set-cookie'][0]).toContain('HttpOnly; SameSite=Lax');
  expect((await agent.get('/api/auth/me')).body.user.name).toBe('Ann');
  expect((await login()).status).toBe(200);
  expect(await countRows('registrations')).toBe(0);
});

test('without the code there is no account, whatever else is sent', async () => {
  await register();

  for (const extra of [{}, { isVerified: true }, { code: '' }, { code: null }, { code: true }]) {
    expect((await post('verify-email', { ...ANN, ...extra })).status).toBe(400);
  }
  const loggedIn = await login();
  expect(loggedIn.status).toBe(202);
  expect(loggedIn.headers['set-cookie']).toBeUndefined();
  expect(await countRows('users')).toBe(0);
});

test.each(['', '12345', '1234567', 'abcdef', '-12345', "1' OR 1", '１２３４５６', 123456, ['123456'], { a: 1 }])(
  'the code %j is not 6 digits, and does not count as an attempt',
  async (code) => {
    await register();

    const response = await verify(code);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { field: 'code', message: 'Please enter the 6 digits from the email.' },
    });
    expect((await pool.query('SELECT attempts FROM email_codes')).rows).toEqual([{ attempts: 0 }]);
  }
);

test('a code can be pasted with spaces', async () => {
  await register();
  const code = getCode(ANN.email);

  expect((await verify(` ${code.slice(0, 3)} ${code.slice(3)} `)).status).toBe(201);
});

test('a wrong code, and the right one after 5 attempts, get the same answer', async () => {
  await register();
  const code = getCode(ANN.email);

  for (let i = 0; i < 5; i += 1) {
    const response = await verify(change(code));
    expect(response.status).toBe(400);
    expect(response.body).toEqual(WRONG_CODE);
  }
  expect((await verify(code)).body).toEqual(WRONG_CODE);
  expect(await countRows('users')).toBe(0);

  await letWaitEnd();
  await login();
  expect((await verify(getCode(ANN.email))).status).toBe(201);
});

test('the right code sent many times at the same moment makes one account and one login', async () => {
  await register();
  const code = getCode(ANN.email);

  const responses = await Promise.all(Array.from({ length: 30 }, () => verify(code)));

  expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
  expect(responses.filter((response) => response.headers['set-cookie'])).toHaveLength(1);
  expect(await countRows('users')).toBe(1);
});

test('many registrations at the same moment send one email', async () => {
  const responses = await Promise.all(Array.from({ length: 30 }, () => register()));

  expect(new Set(statuses(responses))).toEqual(new Set([202]));
  expect(getEmails(ANN.email)).toHaveLength(1);
});

test('a log in before the code sends a new one, but only once a minute', async () => {
  await register();
  const first = getCode(ANN.email);

  const early = await login();
  expect(early.status).toBe(202);
  expect(early.body.resendInSeconds).toBeGreaterThan(50);
  expect(getEmails(ANN.email)).toHaveLength(1);

  await letWaitEnd();
  const responses = await Promise.all([login(), login(), register()]);

  expect(statuses(responses)).toEqual([202, 202, 202]);
  expect(getEmails(ANN.email)).toHaveLength(2);
  if (first !== getCode(ANN.email)) expect((await verify(first)).body).toEqual(WRONG_CODE);
  expect((await verify(getCode(ANN.email))).status).toBe(201);
});

test('registering again replaces the name and password, so nobody can block an address', async () => {
  await register(STRANGER);
  await register();

  expect((await login(STRANGER)).body).toEqual(WRONG_LOGIN);
  const verified = await verify(getCode(ANN.email));

  expect(verified.body.user.name).toBe('Ann');
  expect((await login()).status).toBe(200);
  expect((await login(STRANGER)).status).toBe(401);
});

// Ann reads the newest code, but the newest registration can be a stranger's.
test('a code never accepts the password of another person', async () => {
  await register();
  const code = getCode(ANN.email);
  await register(STRANGER);

  const response = await verify(code);

  expect(response.status).toBe(401);
  expect(response.body).toEqual(WRONG_LOGIN);
  expect(await countRows('users')).toBe(0);
});

test('the code of one person does not work for another', async () => {
  const ben = { name: 'Ben', email: 'ben@example.com', password: 'long-enough' };
  await register();
  await register(ben);

  const response = await verify(getCode(ben.email));

  if (getCode(ben.email) !== getCode(ANN.email)) expect(response.body).toEqual(WRONG_CODE);
  expect((await verify(getCode(ben.email), ben)).body.user.name).toBe('Ben');
});

// Each line is something a stranger can do with the address of someone else.
test('no answer tells a stranger if an address has an account', async () => {
  await createAccount();
  await letWaitEnd();
  const known = STRANGER;
  const unknown = { ...STRANGER, email: 'nobody@example.com' };
  const steps = [
    (person) => login(person),
    (person) => verify('000000', person),
    (person) => register(person),
    (person) => login(person),
    (person) => login({ ...person, password: 'another-password' }),
    ...Array(6).fill((person) => verify('000000', person)),
    (person) => register(person),
  ];

  for (const send of steps) {
    const answers = [await send(known), await send(unknown)].map(({ status, body, headers }) => ({
      status,
      // The seconds go on counting between the two requests.
      body: body.resendInSeconds ? Math.ceil(body.resendInSeconds / 10) : body,
      headers: Object.keys(headers),
    }));
    expect(answers[0]).toEqual(answers[1]);
  }
});

test('the owner of an address with an account learns that someone tried', async () => {
  await createAccount();
  await letWaitEnd();

  await register(STRANGER);

  const email = getEmails(ANN.email).at(-1);
  expect(email.subject).toBe('You already have a Sweety account');
  expect(email.text).not.toMatch(/\d{6}/);
  expect((await login()).status).toBe(200);
  expect((await pool.query('SELECT name FROM users')).rows).toEqual([{ name: 'Ann' }]);
});

test('a wrong password takes the same password work for every address', async () => {
  await createAccount();
  await register({ ...ANN, email: 'waiting@example.com' });
  const compare = vi.spyOn(bcrypt, 'compare');

  for (const email of [ANN.email, 'waiting@example.com', 'nobody@example.com']) {
    compare.mockClear();
    expect((await login({ email, password: 'wrong-password' })).status).toBe(401);
    expect(compare).toHaveBeenCalledTimes(2);
  }
});

test.each([
  ['401', () => Response.json({ code: 'unauthorized', message: 'Key not found' }, { status: 401 })],
  ['429', () => Response.json({ code: 'too_many_requests' }, { status: 429 })],
  ['no answer', () => Promise.reject(new TypeError('fetch failed'))],
])('when Brevo gives %s, nobody is let in, and can try again at once', async (name, fail) => {
  await createAccount({ ...ANN, email: 'known@example.com' });
  await letWaitEnd();
  fetch.mockImplementation(async () => fail());

  for (const send of [register, login]) {
    const response = await send();
    expect(response.status).toBe(502);
    expect(response.body).toEqual(NOT_SENT);
    expect(response.headers['set-cookie']).toBeUndefined();
  }
  // An address with an account gets the same answer.
  expect((await register({ ...STRANGER, email: 'known@example.com' })).body).toEqual(NOT_SENT);
  expect(await countRows('users')).toBe(1);

  fetch.mockImplementation(fakeBrevo);
  expect((await login()).status).toBe(202);
  expect((await verify(getCode(ANN.email))).status).toBe(201);
});

test('the log and the answers hold no code, password, address or key', async () => {
  const answers = [await register(), await verify('000000')];
  const code = getCode(ANN.email);
  await letWaitEnd();
  fetch.mockResolvedValueOnce(
    Response.json({ code: 'invalid_parameter', message: `${ANN.email} test-key` }, { status: 400 })
  );
  answers.push(await login());

  expect(log).toHaveBeenCalledExactlyOnceWith(
    'An email was not sent:',
    'Brevo answered 400 invalid_parameter',
    ''
  );
  const texts = [JSON.stringify(log.mock.calls), ...answers.map(({ text }) => text)];
  for (const text of texts) {
    for (const secret of [code, ANN.password, ANN.email, 'test-key', '$2b$']) {
      expect(text).not.toContain(secret);
    }
  }
});

test('nothing that a person typed is in an email', async () => {
  const name = '<b>Win</b> https://bad.example.com\r\nBcc: all@example.com';

  await register({ ...ANN, name });

  const [, { body }] = fetch.mock.calls[0];
  expect(body).not.toMatch(/Win|bad\.example|Bcc/);
  expect(JSON.parse(body).to).toEqual([{ email: ANN.email }]);
  expect((await verify(getCode(ANN.email))).body.user.name).toBe(name);
});

test.each(['a@example.com\r\nBcc: x@example.com', 'a@example.com, b@example.com'])(
  'the address %j gets no email',
  async (email) => {
    expect((await register({ ...ANN, email })).status).toBe(400);
    expect(sentEmails).toEqual([]);
  }
);

test('registrations that were never finished are deleted after a day', async () => {
  await register();
  await pool.query("UPDATE registrations SET created_at = now() - interval '25 hours'");

  await register({ ...ANN, email: 'ben@example.com' });

  expect((await pool.query('SELECT email FROM registrations')).rows).toEqual([
    { email: 'ben@example.com' },
  ]);
});

test('someone who had an account before can log in without a code', async () => {
  config.isEmailOn = false;
  expect((await register()).status).toBe(201);
  config.isEmailOn = true;

  expect((await login()).status).toBe(200);
  expect(sentEmails).toEqual([]);
});

test('with EMAIL_VERIFICATION off, nobody needs a code and no email is sent', async () => {
  config.isEmailOn = false;

  expect((await register()).status).toBe(201);
  expect((await register()).status).toBe(409);
  expect((await login()).status).toBe(200);
  expect((await login(STRANGER)).body).toEqual(WRONG_LOGIN);
  expect(fetch).not.toHaveBeenCalled();
});

test('the code from the email confirms the address', async () => {
  await createAccount();

  const { rows } = await pool.query('SELECT email_confirmed_at AS at FROM users');
  expect(rows[0].at).toBeInstanceOf(Date);
});

test('without email codes no address is confirmed', async () => {
  config.isEmailOn = false;

  await register();

  const { rows } = await pool.query('SELECT email_confirmed_at AS at FROM users');
  expect(rows).toEqual([{ at: null }]);
});
