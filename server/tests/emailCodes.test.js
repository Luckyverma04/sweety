import { afterEach, expect, test, vi } from 'vitest';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { checkCode, createCode, forgetCode } from '../src/services/emailCodes.js';

const EMAIL = 'test@example.com';
const OTHER = 'other@example.com';
const WRONG_CODE = {
  status: 400,
  field: 'code',
  message: 'This code is wrong or has expired. Check it, or send a new one.',
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// true when the code is accepted. Every refusal must look the same.
function isAccepted(code, email = EMAIL, purpose = 'register') {
  return checkCode(email, purpose, code).then(
    () => true,
    (error) => {
      expect(error).toMatchObject(WRONG_CODE);
      return false;
    }
  );
}

const create = (email = EMAIL, purpose = 'register') => createCode(email, purpose);

// Another code than the right one.
const change = (code, by = 1) => String((Number(code) + by) % 1_000_000).padStart(6, '0');

// Moves the rows into the past, as if this time had gone by.
function letTimePass(seconds) {
  return pool.query(
    `UPDATE email_codes SET expires_at = expires_at - $1 * interval '1 second',
       next_email_at = next_email_at - $1 * interval '1 second'`,
    [seconds]
  );
}

test('a code has 6 digits, and only a hash of it is stored', async () => {
  const codes = [];
  for (let i = 0; i < 40; i += 1) codes.push((await create(`${i}@example.com`)).code);

  for (const code of codes) expect(code).toMatch(/^\d{6}$/);
  expect(new Set(codes).size).toBeGreaterThan(35);
  const { rows } = await pool.query('SELECT * FROM email_codes');
  expect(new Set(rows.map((row) => row.code_hash)).size).toBe(40);
  for (const row of rows) expect(row.code_hash).toMatch(/^[0-9a-f]{64}$/);
});

test('a code is drawn from all million numbers, and one that starts with zeros keeps them', async () => {
  const randomInt = vi.fn(() => 42);
  vi.resetModules();
  vi.doMock('node:crypto', async (load) => ({ ...(await load()), randomInt }));
  const small = await import('../src/services/emailCodes.js');
  const { pool: otherPool } = await import('../src/db.js');

  expect((await small.createCode(EMAIL, 'register')).code).toBe('000042');
  // One argument: from 0 up to, and without, a million.
  expect(randomInt).toHaveBeenCalledWith(1_000_000);

  vi.doUnmock('node:crypto');
  await otherPool.end();
});

test('the right code works once', async () => {
  const { code } = await create();

  expect(await isAccepted(code)).toBe(true);
  expect(await isAccepted(code)).toBe(false);
});

test('the right code sent many times at the same moment works once', async () => {
  const { code } = await create();

  const results = await Promise.all(Array.from({ length: 30 }, () => isAccepted(code)));

  expect(results.filter(Boolean)).toHaveLength(1);
});

test('the 5th attempt can still be right', async () => {
  const { code } = await create();
  for (let i = 0; i < 4; i += 1) expect(await isAccepted(change(code))).toBe(false);

  expect(await isAccepted(code)).toBe(true);
});

test('after 5 wrong attempts the right code is refused', async () => {
  const { code } = await create();
  for (let i = 0; i < 5; i += 1) expect(await isAccepted(change(code))).toBe(false);

  expect(await isAccepted(code)).toBe(false);
});

test('100 wrong codes at once use up the attempts, so the right one is refused', async () => {
  const { code } = await create();

  await Promise.all(Array.from({ length: 100 }, (_, i) => isAccepted(change(code, i + 1))));

  const { rows } = await pool.query('SELECT attempts FROM email_codes');
  expect(rows).toEqual([{ attempts: 5 }]);
  expect(await isAccepted(code)).toBe(false);
});

test('the right code hidden among 40 guesses at once never gets more than 5 attempts', async () => {
  let accepted = 0;
  for (let round = 0; round < 6; round += 1) {
    const email = `${round}@example.com`;
    const { code } = await create(email);
    const guesses = Array.from({ length: 40 }, (_, i) => (i === 30 ? code : change(code, i + 1)));
    const results = await Promise.all(guesses.map((guess) => isAccepted(guess, email)));
    accepted += results.filter(Boolean).length;
  }

  expect(accepted).toBe(0);
});

test('a code works for 5 minutes and no longer', async () => {
  const { code } = await create();
  await create(OTHER);
  const { code: late } = await create('late@example.com');

  await letTimePass(299);
  expect(await isAccepted(code)).toBe(true);
  await letTimePass(1);
  expect(await isAccepted(late, 'late@example.com')).toBe(false);
});

test('a code works only for its own address and purpose', async () => {
  const { code } = await create();
  await create(EMAIL, 'reset_password');
  await create(OTHER);

  expect(await isAccepted(code, EMAIL, 'reset_password')).toBe(false);
  expect(await isAccepted(code, OTHER)).toBe(false);
  expect(await isAccepted(code)).toBe(true);
});

// Someone who can write to the table still cannot move a code to another address or purpose.
test('a stored hash belongs to its address and purpose', async () => {
  const { code } = await create();
  await create(OTHER);
  await create(EMAIL, 'reset_password');
  await pool.query(
    `UPDATE email_codes SET code_hash =
       (SELECT code_hash FROM email_codes WHERE email = $1 AND purpose = 'register')`,
    [EMAIL]
  );

  expect(await isAccepted(code, OTHER)).toBe(false);
  expect(await isAccepted(code, EMAIL, 'reset_password')).toBe(false);
});

test('the hash needs the secret of this server', async () => {
  const { code } = await create();
  vi.stubEnv('JWT_SECRET', 'another secret');
  vi.resetModules();
  const other = await import('../src/services/emailCodes.js');

  await expect(other.checkCode(EMAIL, 'register', code)).rejects.toMatchObject(WRONG_CODE);

  await (await import('../src/db.js')).pool.end();
  expect(await isAccepted(code)).toBe(true);
});

test('there is no second code within 60 seconds, and the first one stays right', async () => {
  const first = await create();
  expect(first.resendInSeconds).toBe(60);

  await letTimePass(20);
  const second = await create();

  expect(second.code).toBeUndefined();
  expect(second.resendInSeconds).toBeGreaterThan(35);
  expect(second.resendInSeconds).toBeLessThanOrEqual(40);
  expect(await isAccepted(first.code)).toBe(true);
});

test('a used code does not end the wait', async () => {
  const { code } = await create();
  await isAccepted(code);

  expect((await create()).code).toBeUndefined();
});

test('many requests at the same moment make one code', async () => {
  const results = await Promise.all(Array.from({ length: 30 }, () => create()));

  expect(results.filter(({ code }) => code)).toHaveLength(1);
});

test('a new code replaces the old one, and has 5 new attempts', async () => {
  const first = await create();
  for (let i = 0; i < 5; i += 1) await isAccepted(change(first.code));
  await letTimePass(60);

  let second = await create();
  // Once in a million, the new code is the old one again.
  while (second.code === first.code) {
    await letTimePass(3600);
    second = await create();
  }

  expect(await isAccepted(first.code)).toBe(false);
  expect(await isAccepted(second.code)).toBe(true);
});

test('after 5 emails the next one waits an hour, and a long rest starts the count again', async () => {
  const waits = [];
  for (let i = 0; i < 5; i += 1) {
    waits.push((await create()).resendInSeconds);
    if (i < 4) await letTimePass(60);
  }
  expect(waits).toEqual([60, 60, 60, 60, 3600]);

  await letTimePass(3500);
  expect((await create()).code).toBeUndefined();
  await letTimePass(100);
  expect((await create()).resendInSeconds).toBe(3600);
  await letTimePass(7201);
  expect((await create()).resendInSeconds).toBe(60);
});

test('old rows of other addresses are deleted, but no code that still works', async () => {
  await create('old@example.com');
  await letTimePass(3700);
  vi.spyOn(config, 'codeMinutes', 'get').mockReturnValue(120);
  const { code } = await create('long@example.com');
  await letTimePass(3700);

  await create();

  const { rows } = await pool.query('SELECT email FROM email_codes ORDER BY email');
  expect(rows.map((row) => row.email)).toEqual(['long@example.com', EMAIL]);
  expect(await isAccepted(code, 'long@example.com')).toBe(true);
});

test('after forgetCode the code is dead and the next one comes at once', async () => {
  const { code } = await create();

  await forgetCode(EMAIL, 'register');

  expect(await isAccepted(code)).toBe(false);
  expect((await create()).code).toMatch(/^\d{6}$/);
});

test('an email that was not sent still counts towards the wait of an hour', async () => {
  for (let i = 0; i < 4; i += 1) {
    await create();
    await forgetCode(EMAIL, 'register');
  }

  expect((await create()).resendInSeconds).toBe(3600);
});
