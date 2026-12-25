import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';

// The link that turns reminder emails off works without a login, so it names the user and proves
// that this server made it. A key of its own: the token is good for nothing else.
const KEY = Buffer.from(hkdfSync('sha256', config.jwtSecret, '', 'sweety unsubscribe', 32));

const sign = (userId) => createHmac('sha256', KEY).update(String(userId)).digest('base64url');

// It does not expire: an old email must still be able to turn the emails off.
export const makeUnsubscribeToken = (userId) => `${userId}.${sign(userId)}`;

// The user of a token, or nothing when this server did not make it.
export function readUnsubscribeToken(token) {
  const [, userId, signature] = /^([1-9]\d{0,8})\.([\w-]{43})$/.exec(token) ?? [];
  if (!userId) return undefined;
  const isOurs = timingSafeEqual(Buffer.from(signature), Buffer.from(sign(userId)));
  return isOurs ? Number(userId) : undefined;
}
