import { config } from '../config.js';

// How both cookies are protected. Shared, because a cookie is removed only by an answer with the same
// attributes as the one that set it. sameSite counts while the client and the API are one address.
export function getCookieAttributes(sameSite) {
  // A page on another site sends a cookie only with SameSite=None, which needs Secure. Partitioned
  // lets it work where other third-party cookies are blocked. See refuseOtherSites.js about CSRF.
  if (config.isCrossSite) {
    return { httpOnly: true, sameSite: 'none', secure: true, partitioned: true };
  }
  return { httpOnly: true, sameSite, secure: config.isProduction };
}
