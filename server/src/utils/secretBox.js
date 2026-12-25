import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { config } from '../config.js';

// Encrypts what must be read again, such as the key of the owner's authenticator app. So a copy of
// the database without JWT_SECRET gives no second factor.
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
// A key for this purpose only, made from JWT_SECRET.
const KEY = Buffer.from(hkdfSync('sha256', config.jwtSecret, '', 'sweety owner second step', 32));

export function seal(plain) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

// Throws when the text was changed, or sealed with another JWT_SECRET.
export function unseal(sealed) {
  const bytes = Buffer.from(sealed, 'base64');
  // Without a fixed length, a shortened tag would be accepted, which is easier to forge.
  const decipher = createDecipheriv(ALGORITHM, KEY, bytes.subarray(0, IV_BYTES), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  const encrypted = bytes.subarray(IV_BYTES + TAG_BYTES);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}
