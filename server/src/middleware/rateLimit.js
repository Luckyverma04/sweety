import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import { record } from '../services/record.js';
import { HttpError } from '../utils/httpError.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Counts the requests of each internet address, in the memory of this server.
function limitRequests(what, options) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    handler: (req) => {
      record(req, 'limit_reached', { detail: what });
      throw new HttpError(429, 'Too many attempts. Please try again in a few minutes.');
    },
    ...options,
  });
}

// Only failed logins count, so the limit stops guessing and not people who log in often. A wrong code
// from an email counts too, and so does a login that answers 202, because it sends a code by email.
export const limitLogins = limitRequests('login', {
  limit: config.loginLimit,
  skipSuccessfulRequests: true,
  // By default a 500 would count too, and then a database that is down would lock people out.
  requestWasSuccessful: (req, res) =>
    (res.statusCode < 400 && res.statusCode !== 202) || res.statusCode >= 500,
});

// Also for a forgotten password: both can send an email.
export const limitRegistrations = limitRequests('registration', { limit: config.registerLimit });
