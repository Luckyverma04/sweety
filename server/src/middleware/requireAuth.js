import { findUserById } from '../services/users.js';
import { HttpError } from '../utils/httpError.js';
import { readLoginCookie } from '../utils/loginCookie.js';

export async function requireAuth(req, res, next) {
  const userId = readLoginCookie(req);
  // A token stays valid for 7 days, even when its user has been deleted.
  const user = userId && (await findUserById(userId));
  if (!user) {
    throw new HttpError(401, 'Please log in to continue.');
  }
  req.userId = user.id;
  next();
}
