import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const COOKIE_NAME = 'token';
const ALGORITHM = 'HS256';
const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;

const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.isProduction };

export function setLoginCookie(res, userId) {
  const token = jwt.sign({ userId }, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: SEVEN_DAYS_IN_SECONDS,
  });
  // The token's life is in seconds, the cookie's in milliseconds.
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SEVEN_DAYS_IN_SECONDS * 1000 });
}
