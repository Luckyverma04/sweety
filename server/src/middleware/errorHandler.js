import { noteServerError } from '../services/requestLog.js';
import { HttpError } from '../utils/httpError.js';
import { describeRoute } from './measureRequests.js';

function toHttpError(error) {
  if (error instanceof HttpError) return error;

  // Express sets a 4xx status when it cannot read a request. Its own message shows internal details.
  if (error.status === 413) {
    return new HttpError(413, 'This request is too large. Please send less and try again.');
  }
  if (error.status >= 400 && error.status < 500) {
    return new HttpError(error.status, 'The request could not be read. Please send valid JSON.');
  }
  return new HttpError(500, 'Something went wrong. Please try again.');
}

// Express recognises an error handler by its 4 arguments, so next must stay.
export function errorHandler(error, req, res, next) {
  const { status, field, message } = toHttpError(error);
  if (status === 500) {
    // Only the stack: a PostgreSQL error object can also hold the row, with its password hash.
    console.error(error.stack);
    noteServerError(describeRoute(req), error);
  }
  res.status(status).json({ error: { field, message } });
}
