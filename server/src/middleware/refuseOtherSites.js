import { config } from '../config.js';
import { HttpError } from '../utils/httpError.js';

export const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

function isFromOtherSite(req) {
  // A page named in FRONTEND_URL is welcome, although it is another site. A browser writes the Origin
  // itself, so no other page can claim to be it.
  if (config.frontendOrigins.includes(req.get('Origin'))) return false;
  // Browsers add this header themselves, and no page can change it.
  const site = req.get('Sec-Fetch-Site');
  if (site) return site !== 'same-origin' && site !== 'none';
  // Old browsers, and pages opened over plain HTTP, send only the address of the page.
  const origin = req.get('Origin');
  if (!origin || origin === config.appOrigin) return false;
  // Behind a rewrite, as on Amplify, Host is the server's own address and not the one of the page.
  // That is why APP_URL is compared above.
  return URL.parse(origin)?.host !== req.get('Host');
}

// SameSite=Lax keeps the login cookie out of requests from other websites, but a page on another port
// or subdomain still sends it. And any website could log the person out, because the answer of
// /logout clears the cookie also when it was not sent.
//
// With FRONTEND_URL the cookie is SameSite=None, and what stops forged requests (CSRF) is:
// 1. It is Partitioned: the browser keeps it for the site of our page, so a page on another site
//    sends none. A browser that does not know Partitioned may send it, so this is not the only guard.
// 2. This check: a request that changes something needs an Origin that is exactly on the list.
// 3. A body is read only as JSON, which another origin can send only after a preflight that
//    allowFrontend refuses.
export function refuseOtherSites(req, res, next) {
  if (!READ_METHODS.includes(req.method) && isFromOtherSite(req)) {
    throw new HttpError(403, 'This request came from another website.');
  }
  next();
}
