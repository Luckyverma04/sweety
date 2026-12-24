import { HttpError } from '../utils/httpError.js';

const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

function isFromOtherSite(req) {
  // Browsers add this header themselves, and no page can change it.
  const site = req.get('Sec-Fetch-Site');
  if (site) return site !== 'same-origin' && site !== 'none';
  // Old browsers, and pages opened over plain HTTP, send only the address of the page.
  const origin = req.get('Origin');
  return Boolean(origin) && URL.parse(origin)?.host !== req.get('Host');
}

// SameSite=Lax keeps the login cookie out of requests from other websites, but a page on another port
// or subdomain still sends it. And any website could log the person out, because the answer of
// /logout clears the cookie also when it was not sent.
export function refuseOtherSites(req, res, next) {
  if (!READ_METHODS.includes(req.method) && isFromOtherSite(req)) {
    throw new HttpError(403, 'This request came from another website.');
  }
  next();
}
