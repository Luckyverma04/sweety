import { HttpError } from './httpError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(isValid, field, message) {
  if (!isValid) throw new HttpError(400, message, field);
}

// Anything that is not text counts as missing. PostgreSQL refuses text with a \0 in it.
function cleanText(value) {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim() : '';
}

function cleanEmail(value) {
  const email = cleanText(value).toLowerCase();
  check(email !== '', 'email', 'Please enter your email.');
  return email;
}

function checkPasswordIsFilled(password) {
  const isFilled = typeof password === 'string' && password !== '';
  check(isFilled, 'password', 'Please enter your password.');
}

export function validateRegistration(body = {}) {
  const name = cleanText(body.name);
  check(name !== '', 'name', 'Please enter your name.');
  check(name.length <= 100, 'name', 'Name must be 100 characters or fewer.');

  const email = cleanEmail(body.email);
  // Before the pattern, which takes seconds on a very long text.
  check(email.length <= 255, 'email', 'Email must be 255 characters or fewer.');
  check(EMAIL_PATTERN.test(email), 'email', 'Please enter a valid email.');

  const { password } = body;
  checkPasswordIsFilled(password);
  check(password.length >= 8, 'password', 'Password must be at least 8 characters.');
  // bcrypt ignores everything after 72 bytes.
  check(
    Buffer.byteLength(password) <= 72,
    'password',
    'Password must be 72 characters or fewer. Emoji and accents count as more than one.'
  );

  return { name, email, password };
}

export function validateLogin(body = {}) {
  const email = cleanEmail(body.email);
  const { password } = body;
  checkPasswordIsFilled(password);
  return { email, password };
}
