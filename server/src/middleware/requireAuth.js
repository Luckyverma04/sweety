import { findLoggedInUser } from '../services/logins.js';
import { HttpError } from '../utils/httpError.js';
import { readLoginCookie } from '../utils/loginCookie.js';

// The client sends the id of the account that its page shows. Another tab can have logged in as
// someone else since then, and the cookie belongs to all tabs. The id can only refuse a request:
// the user always comes from the cookie.
function isPageOfAnotherAccount(req, user) {
  const pageAccountId = req.get('X-Account-Id');
  return pageAccountId !== undefined && pageAccountId !== String(user.id);
}

export async function requireAuth(req, res, next) {
  const login = readLoginCookie(req);
  // A token stays valid for 7 days, even after a log out or when its user has been deleted.
  const user = login && (await findLoggedInUser(login));
  if (!user) {
    throw new HttpError(401, 'Please log in to continue.');
  }
  if (isPageOfAnotherAccount(req, user)) {
    throw new HttpError(409, 'Another account is logged in now. Please reload the page.');
  }
  req.userId = user.id;
  req.user = user;
  next();
}
