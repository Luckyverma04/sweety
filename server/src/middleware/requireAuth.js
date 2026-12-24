import { findLoggedInUser } from '../services/logins.js';
import { HttpError } from '../utils/httpError.js';
import { readLoginCookie } from '../utils/loginCookie.js';

export async function requireAuth(req, res, next) {
  const login = readLoginCookie(req);
  // A token stays valid for 7 days, even after a log out or when its user has been deleted.
  const user = login && (await findLoggedInUser(login));
  if (!user) {
    throw new HttpError(401, 'Please log in to continue.');
  }
  req.userId = user.id;
  next();
}
