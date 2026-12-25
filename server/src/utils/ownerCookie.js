import { config } from '../config.js';

// The second cookie, for the console only. Unlike the login, no other website can make a browser
// send it, not even with a link, and it goes to no other address.
const COOKIE_NAME = 'owner';

function getOptions() {
  return { httpOnly: true, sameSite: 'strict', path: '/api/admin', secure: config.isProduction };
}

export function setOwnerCookie(res, token, hours) {
  res.cookie(COOKIE_NAME, token, { ...getOptions(), maxAge: hours * 60 * 60 * 1000 });
}

export function clearOwnerCookie(res) {
  res.clearCookie(COOKIE_NAME, getOptions());
}

export function readOwnerCookie(req) {
  return req.cookies[COOKIE_NAME];
}
