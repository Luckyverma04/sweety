import { expect, test } from 'vitest';
import {
  accountExistsEmail,
  passwordChangedEmail,
  resetPasswordEmail,
  verifyEmail,
} from '../src/emails/messages.js';

const EMAILS = [
  ['verify', verifyEmail('012345')],
  ['reset', resetPasswordEmail('012345')],
  ['account exists', accountExistsEmail()],
  ['password changed', passwordChangedEmail()],
];

test.each(EMAILS)('the %s email loads nothing and has no links', (name, { html, text }) => {
  expect(html).not.toMatch(/<(img|script|link|a|form|iframe)\b|https?:|url\(|@import/i);
  expect(text).not.toMatch(/https?:|<|undefined/);
  expect(html).not.toContain('undefined');
});

// The email can be seen by others, and the use of Sweety alone says something about a person's health.
test.each(EMAILS)('the %s email does not say what Sweety is for', (name, email) => {
  expect(Object.values(email).join(' ')).not.toMatch(
    /glucose|blood|sugar|diabet|insulin|health|patient|reading|report|mg\/dl|diary/i
  );
});

test.each(EMAILS.slice(0, 2))(
  'the %s email has the code in both versions, but not in the subject',
  (name, email) => {
    expect(email.html).toContain('>012345</p>');
    expect(email.text).toMatch(/^012345$/m);
    expect(email.text).toContain('5 minutes');
    expect(email.subject).not.toContain('012345');
  }
);

test.each(EMAILS.slice(2))('the %s email has no code', (name, { html, text }) => {
  expect(text).not.toMatch(/\d/);
  expect(html).not.toContain('class="code"');
});
