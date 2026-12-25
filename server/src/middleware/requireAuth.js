import { findLoggedInUser } from '../services/logins.js';
import { noteOwner } from '../services/requestLog.js';
import { noteSeen } from '../services/seenLogins.js';
import { HttpError } from '../utils/httpError.js';
import { readLoginCookie } from '../utils/loginCookie.js';

// The client sends the id of the account that its page shows. Another tab can have logged in as
// someone else since then, and the cookie belongs to all tabs. The id can only refuse a request:
// the user always comes from the cookie.
export function refusePageOfAnotherAccount(req, user) {
  const pageAccountId = req.get('X-Account-Id');
  if (pageAccountId !== undefined && pageAccountId !== String(user.id)) {
    throw new HttpError(409, 'Another account is logged in now. Please reload the page.');
  }
}

// Who the login cookie belongs to. user is missing when nobody is logged in: a token stays valid
// for 7 days, even after a log out or when its user has been deleted or disabled.
export async function findRequestUser(req) {
  const login = readLoginCookie(req);
  const user = login && (await findLoggedInUser(login));
  return { login, user };
}

export async function requireAuth(req, res, next) {
  const { login, user } = await findRequestUser(req);
  if (!user) {
    throw new HttpError(401, 'Please log in to continue.');
  }
  refusePageOfAnotherAccount(req, user);
  noteOwner(user.hasOwner);
  // Without an owner there is no list of logins to keep up to date.
  if (user.hasOwner) noteSeen(login.loginId);
  req.userId = user.id;
  req.user = user;
  next();
}
