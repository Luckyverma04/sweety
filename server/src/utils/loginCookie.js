import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getCookieAttributes } from './cookieAttributes.js';

const COOKIE_NAME = 'token';
const ALGORITHM = 'HS256';
const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;

// Shared, so that logout clears the same cookie that login set.
const cookieOptions = getCookieAttributes('lax');

// Returns what the list of logins keeps of it. The token itself is only in the cookie.
export function setLoginCookie(res, userId, passwordVersion = 0) {
  const token = jwt.sign({ userId, passwordVersion }, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: SEVEN_DAYS_IN_SECONDS,
    // Every login gets its own id, so a log out can cancel this one and no other.
    jwtid: randomUUID(),
  });
  // The token's life is in seconds, the cookie's in milliseconds.
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SEVEN_DAYS_IN_SECONDS * 1000 });
  const { jti, exp } = jwt.decode(token);
  return { loginId: jti, userId, passwordVersion, expiresAt: exp };
}

export function clearLoginCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}

export function readLoginCookie(req) {
  try {
    const token = req.cookies[COOKIE_NAME];
    // A login from before passwords had a version has none. It belongs to the first password.
    const { userId, passwordVersion = 0, jti, exp } = jwt.verify(token, config.jwtSecret, {
      algorithms: [ALGORITHM],
    });
    return { userId, passwordVersion, loginId: jti, expiresAt: exp };
  } catch {
    // Missing, broken, expired or wrongly signed: in every case nobody is logged in.
    return null;
  }
}
