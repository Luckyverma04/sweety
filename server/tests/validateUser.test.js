import { expect, test } from 'vitest';
import { validateLogin, validateRegistration } from '../src/utils/validateUser.js';

const VALID = { name: 'Test User', email: 'test@example.com', password: 'long-enough' };
const NOT_TEXT = [undefined, null, 123, ['a'], { a: 1 }];

function getError(validate, body) {
  try {
    validate(body);
  } catch ({ status, field, message }) {
    return { status, field, message };
  }
}

test('trims the name and email, and saves the email in lowercase', () => {
  const body = { ...VALID, name: '  Test User ', email: ' TEST@Example.com ' };

  expect(validateRegistration(body)).toEqual(VALID);
  expect(validateLogin(body)).toEqual({ email: VALID.email, password: VALID.password });
});

test.each([
  ...[...NOT_TEXT, '', '   '].map((value) => ['name', value, 'Please enter your name.']),
  ['name', 'a'.repeat(101), 'Name must be 100 characters or fewer.'],
  ...[...NOT_TEXT, '', '   '].map((value) => ['email', value, 'Please enter your email.']),
  ['email', `${'a'.repeat(244)}@example.com`, 'Email must be 255 characters or fewer.'],
  ['email', 'test', 'Please enter a valid email.'],
  ['email', 'test@example', 'Please enter a valid email.'],
  ['email', 'test user@example.com', 'Please enter a valid email.'],
  ...[...NOT_TEXT, ''].map((value) => ['password', value, 'Please enter your password.']),
  ['password', '1234567', 'Password must be at least 8 characters.'],
  ['password', 'a'.repeat(73), 'Password must be 72 characters or fewer. Emoji and accents count as more than one.'],
  ['password', '😀'.repeat(19), 'Password must be 72 characters or fewer. Emoji and accents count as more than one.'],
])('register refuses %s %j', (field, value, message) => {
  const error = getError(validateRegistration, { ...VALID, [field]: value });

  expect(error).toEqual({ status: 400, field, message });
});

test.each([
  ['name', 'a'.repeat(100)],
  ['email', `${'a'.repeat(243)}@example.com`],
  ['password', '12345678'],
  ['password', 'a'.repeat(72)],
])('register accepts %s at the limit: %s', (field, value) => {
  expect(validateRegistration({ ...VALID, [field]: value })[field]).toBe(value);
});

test.each([
  ['email', 'Please enter your email.'],
  ['password', 'Please enter your password.'],
])('login refuses a missing %s', (field, message) => {
  for (const value of [...NOT_TEXT, '']) {
    const error = getError(validateLogin, { ...VALID, [field]: value });
    expect(error).toEqual({ status: 400, field, message });
  }
});
