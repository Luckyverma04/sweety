import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Time-based codes as in RFC 6238, with the settings that every authenticator app knows: SHA-1,
// a new code every 30 seconds, 6 digits.
const STEP_MILLISECONDS = 30_000;
const DIGITS = 6;
// The 32 characters of base32, the form in which an app takes a typed key.
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
// The phone's clock may be a little off, so the code before and the code after count too.
const STEPS_ALLOWED = [-1, 0, 1];

export function toBase32(bytes) {
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{1,5}/g).map((five) => BASE32[parseInt(five.padEnd(5, '0'), 2)]).join('');
}

export function randomBase32(bytes) {
  return toBase32(randomBytes(bytes));
}

export function makeCode(secret, step, digits = DIGITS) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', secret).update(counter).digest();
  // RFC 4226: the last 4 bits say where in the hash the number starts.
  const number = hash.readUInt32BE(hash.at(-1) & 0xf) & 0x7fffffff;
  return String(number % 10 ** digits).padStart(digits, '0');
}

export function getStep(now = Date.now()) {
  return Math.floor(now / STEP_MILLISECONDS);
}

// The step whose code this is, or nothing. The caller has to refuse a step that was used before.
export function findStep(secret, code, now = Date.now()) {
  if (!new RegExp(`^\\d{${DIGITS}}$`).test(code)) return undefined;
  const step = getStep(now);
  // All are compared, in constant time, so the answer's time tells nothing about a code.
  const matches = STEPS_ALLOWED.map((offset) =>
    timingSafeEqual(Buffer.from(makeCode(secret, step + offset)), Buffer.from(code))
  );
  const match = matches.indexOf(true);
  return match === -1 ? undefined : step + STEPS_ALLOWED[match];
}
