import { config } from '../config.js';

const METHODS = 'GET, POST, PUT, DELETE';
// The only headers that the client adds. See client/src/api.js.
const HEADERS = 'Content-Type, X-Account-Id';
// How long a browser may remember the answer to a preflight. Chrome keeps it 2 hours at most.
const PREFLIGHT_SECONDS = 2 * 60 * 60;

// CORS, for a client that is hosted on another address than this API. Only an address that is exactly
// in FRONTEND_URL gets the headers: any other page can read no answer. It runs before everything that
// can refuse a request, so that the client can read the refusal too.
export function allowFrontend(req, res, next) {
  if (config.frontendOrigins.length === 0) return next();
  // Also without the headers: what a cache keeps for one page must not be given to another.
  res.vary('Origin');
  const origin = req.get('Origin');
  if (!config.frontendOrigins.includes(origin)) return next();
  res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' });
  if (req.method !== 'OPTIONS' || !req.get('Access-Control-Request-Method')) return next();
  res.set({
    'Access-Control-Allow-Methods': METHODS,
    'Access-Control-Allow-Headers': HEADERS,
    'Access-Control-Max-Age': String(PREFLIGHT_SECONDS),
  });
  res.status(204).end();
}
