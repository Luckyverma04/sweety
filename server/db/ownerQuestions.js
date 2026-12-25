import { randomBytes } from 'node:crypto';
import { HttpError } from '../src/utils/httpError.js';
import { inGroupsOfFour, makeRecoveryCodes } from '../src/utils/recoveryCodes.js';
import { findStep, toBase32 } from '../src/utils/totp.js';
import { isTooLongForBcrypt, validateEmail } from '../src/utils/validateUser.js';

// NIST asks for 15 where a password alone opens something, as this one does the diary.
export const OWNER_PASSWORD_LENGTH = 15;

export class Stopped extends Error {
  constructor() {
    super('Stopped. Nothing was saved.');
  }
}

// Repeats the question until the answer is accepted. An empty answer stops the command.
async function askUntil(askOne, say, question, findProblem) {
  for (;;) {
    const answer = await askOne(question);
    if (!answer) throw new Stopped();
    const problem = findProblem(answer);
    if (!problem) return answer;
    say(problem);
  }
}

function findEmailProblem(email) {
  try {
    // db:seed replaces the demo account, and its password is public.
    const isDemo = validateEmail({ email }) === 'demo@example.com';
    return isDemo ? 'Use your own address, not the one of the demo account.' : '';
  } catch (error) {
    if (error instanceof HttpError) return error.message;
    throw error;
  }
}

export async function askEmail({ ask, say }) {
  const email = await askUntil(ask, say, 'Email address of the owner: ', findEmailProblem);
  return validateEmail({ email });
}

export async function askName({ ask, say }) {
  const name = await askUntil(ask, say, 'Name: ', (text) => {
    const length = text.trim().length;
    return length === 0 || length > 100 ? 'A name has 1 to 100 characters.' : '';
  });
  return name.trim();
}

function findPasswordProblem(password) {
  if (password.length < OWNER_PASSWORD_LENGTH) {
    return `Use at least ${OWNER_PASSWORD_LENGTH} characters.`;
  }
  return isTooLongForBcrypt(password) ? 'That is too long: 72 characters or fewer.' : '';
}

export async function askNewPassword({ askHidden, say }) {
  const question = `New password, at least ${OWNER_PASSWORD_LENGTH} characters: `;
  for (;;) {
    const password = await askUntil(askHidden, say, question, findPasswordProblem);
    if ((await askHidden('The same password again: ')) === password) return password;
    say('The two passwords differ.');
  }
}

// Nothing is saved until the app shows a right code, so a mistake in the key locks nobody out.
export async function askSecondStep({ ask, say }) {
  const key = randomBytes(20);
  say('Type this setup key into your authenticator app (time based, 6 digits):');
  say(`\n    ${inGroupsOfFour(toBase32(key))}\n`);
  let step;
  await askUntil(ask, say, 'The 6 digits that the app shows now: ', (code) => {
    step = findStep(key, code.replace(/\s/g, ''));
    return step === undefined ? 'That code is not right. Check the key and the clock.' : '';
  });
  return { key, step, recoveryCodes: makeRecoveryCodes() };
}

export function showRecoveryCodes({ say }, { recoveryCodes }) {
  say('Recovery codes. Each works once, in place of the code from the phone:\n');
  for (const code of recoveryCodes) say(`    ${inGroupsOfFour(code)}`);
  say('\nWrite them on paper. They are not shown again.');
}

export async function confirm({ ask }, question) {
  if ((await ask(`${question} (yes/no) `)).trim().toLowerCase() !== 'yes') throw new Stopped();
}
