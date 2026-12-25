import { check } from './httpError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

// bcrypt ignores everything after 72 bytes.
export function isTooLongForBcrypt(password) {
  return Buffer.byteLength(password) > 72;
}

// The password alone, to prove again who is logged in.
export function validatePassword(body = {}) {
  checkPasswordIsFilled(body.password);
  return body.password;
}

export function validateEmail(body = {}) {
  const email = cleanEmail(body.email);
  // Before the pattern, which takes seconds on a very long text.
  check(email.length <= 255, 'email', 'Email must be 255 characters or fewer.');
  check(EMAIL_PATTERN.test(email), 'email', 'Please enter a valid email.');
  return email;
}

function checkNewPassword(password) {
  checkPasswordIsFilled(password);
  check(password.length >= 8, 'password', 'Password must be at least 8 characters.');
  check(
    !isTooLongForBcrypt(password),
    'password',
    'Password must be 72 characters or fewer. Emoji and accents count as more than one.'
  );
}

export function validateRegistration(body = {}) {
  const name = cleanText(body.name);
  check(name !== '', 'name', 'Please enter your name.');
  check(name.length <= 100, 'name', 'Name must be 100 characters or fewer.');
  const email = validateEmail(body);
  const { password } = body;
  checkNewPassword(password);
  return { name, email, password };
}

export function validateLogin(body = {}) {
  const email = cleanEmail(body.email);
  const { password } = body;
  checkPasswordIsFilled(password);
  return { email, password };
}

// Spaces are removed, because a pasted code is often "123 456".
function cleanCode(value) {
  const code = cleanText(value).replace(/\s/g, '');
  check(/^\d{6}$/.test(code), 'code', 'Please enter the 6 digits from the email.');
  return code;
}

export function validateVerification(body = {}) {
  return { ...validateLogin(body), code: cleanCode(body.code) };
}

export function validateNewPassword(body = {}) {
  const email = cleanEmail(body.email);
  const code = cleanCode(body.code);
  const { password } = body;
  checkNewPassword(password);
  return { email, code, password };
}
