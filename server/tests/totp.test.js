import { expect, test } from 'vitest';
import { findStep, getStep, makeCode, randomBase32, toBase32 } from '../src/utils/totp.js';

// The test values of RFC 6238, appendix B, for SHA-1. They have 8 digits.
const SECRET = Buffer.from('12345678901234567890');

test.each([
  [59, '94287082'],
  [1111111109, '07081804'],
  [1111111111, '14050471'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
  [20000000000, '65353130'],
])('gives the code of RFC 6238 at %i seconds', (seconds, code) => {
  const step = getStep(seconds * 1000);

  expect(makeCode(SECRET, step, 8)).toBe(code);
  expect(makeCode(SECRET, step)).toBe(code.slice(2));
});

test('accepts the code of now, of one step before and of one step after, and no other', () => {
  const now = 1234567890_000;
  const step = getStep(now);
  const find = (offset) => findStep(SECRET, makeCode(SECRET, step + offset), now);

  expect([-2, -1, 0, 1, 2].map(find)).toEqual([undefined, step - 1, step, step + 1, undefined]);
});

test.each(['', '12345', '1234567', '12345a', '000000\n'])('finds no step for "%s"', (code) => {
  expect(findStep(SECRET, code)).toBeUndefined();
});

// From RFC 4648, without the padding.
test.each([
  ['f', 'MY'],
  ['foo', 'MZXW6'],
  ['foobar', 'MZXW6YTBOI'],
])('writes "%s" in base32 as %s', (text, expected) => {
  expect(toBase32(Buffer.from(text))).toBe(expected);
});

test('makes a key of 32 characters from 20 random bytes', () => {
  expect(randomBase32(20)).toMatch(/^[A-Z2-7]{32}$/);
  expect(randomBase32(20)).not.toBe(randomBase32(20));
});
