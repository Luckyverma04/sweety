import { createHash } from 'node:crypto';
import { randomBase32 } from './totp.js';

// Each works once, in place of the code from a lost phone. 10 random bytes are 16 characters, too
// many to guess, so a plain hash is enough to store them.
const HOW_MANY = 8;
const BYTES = 10;

export function makeRecoveryCodes() {
  return Array.from({ length: HOW_MANY }, () => randomBase32(BYTES));
}

// Easier to copy from the screen to paper.
export function inGroupsOfFour(text) {
  return text.match(/.{1,4}/g).join(' ');
}

// Capital or small letters, with or without the spaces: it is typed from paper.
export function hashRecoveryCode(code) {
  return createHash('sha256').update(code.replace(/[\s-]/g, '').toUpperCase()).digest('hex');
}
