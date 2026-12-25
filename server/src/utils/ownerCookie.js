import { getCookieAttributes } from './cookieAttributes.js';

// The second cookie, for the console only. Unlike the login, no other website can make a browser
// send it, not even with a link, and it goes to no other address. With FRONTEND_URL it has to be
// SameSite=None, and refuseOtherSites.js explains what protects it then.
const COOKIE_NAME = 'owner';

function getOptions() {
  return { ...getCookieAttributes('strict'), path: '/api/admin' };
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
