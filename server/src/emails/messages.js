import { config } from '../config.js';
import { SLOT_LABELS } from '../utils/slots.js';
import { buildEmail } from './buildEmail.js';

// An email can be read on a lock screen or by someone else, so none says what Sweety is for.

const MINUTES = `${config.codeMinutes} ${config.codeMinutes === 1 ? 'minute' : 'minutes'}`;
const CODE_RULES = `The code works for ${MINUTES}, and only once. Never give it to anyone: Sweety will not ask you for it.`;

export function verifyEmail(code) {
  const email = buildEmail({
    subject: 'Verify your email for Sweety',
    title: 'Verify your email',
    intro: 'Enter this code in Sweety to finish your account.',
    code,
    notes: [CODE_RULES, 'If you did not create an account, you can ignore this email.'],
  });
  return { purpose: 'verify', ...email };
}

export function accountExistsEmail() {
  const email = buildEmail({
    subject: 'You already have a Sweety account',
    title: 'You already have an account',
    intro:
      'Someone tried to create a Sweety account with this email address, but it already has one. Nothing was changed.',
    notes: [
      'If it was you, please log in. If you do not know your password, choose “Forgot password?” on the Log in page.',
      'If it was not you, you can ignore this email.',
    ],
  });
  return { purpose: 'account_exists', ...email };
}

export function resetPasswordEmail(code) {
  const email = buildEmail({
    subject: 'Choose a new password for Sweety',
    title: 'Choose a new password',
    intro: 'Enter this code in Sweety, together with your new password.',
    code,
    notes: [
      CODE_RULES,
      'If you did not ask for it, you can ignore this email. Your password stays the same.',
    ],
  });
  return { purpose: 'reset', ...email };
}

export function passwordChangedEmail() {
  const email = buildEmail({
    subject: 'Your Sweety password was changed',
    title: 'Your password was changed',
    intro: 'Your Sweety account has a new password. All devices were logged out.',
    notes: [
      'If it was not you, someone else can read your email. Change the password of your email first. Then choose “Forgot password?” on the Log in page of Sweety.',
    ],
  });
  return { purpose: 'password_changed', ...email };
}

// unsubscribeUrl turns these emails off without a login. The headers let a mail program offer that
// as a button of its own.
export function reminderEmail(slot, unsubscribeUrl) {
  const email = buildEmail({
    subject: 'A reminder from Sweety',
    title: 'Your reminder',
    intro: `You asked for a reminder: ${SLOT_LABELS[slot]}`,
    notes: ['You get this because you turned reminder emails on.'],
    link: { url: unsubscribeUrl, label: 'Turn these emails off' },
  });
  const headers = {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
  return { purpose: 'reminder', headers, ...email };
}
