import { noteRequest } from '../services/requestLog.js';

// The route as it is written in the code, such as "GET /api/readings/:id", never the address that
// was asked for. After an error req.baseUrl is empty in Express 5, so the two first parts of the
// address stand in for it, and only when a route matched.
export function describeRoute(req) {
  if (!req.route) return 'not matched';
  const mount = req.originalUrl.split('?')[0].split('/').slice(0, 3).join('/').toLowerCase();
  const path = req.route.path === '/' ? '' : req.route.path;
  return `${req.method} ${path.startsWith('/api/') ? path : mount + path}`;
}

export function measureRequests(req, res, next) {
  // Render asks for /api/health all the time. Writing that down would keep the database awake.
  if (req.path.toLowerCase() !== '/api/health') {
    const start = performance.now();
    res.on('finish', () => {
      noteRequest(describeRoute(req), res.statusCode, performance.now() - start);
    });
  }
  next();
}
