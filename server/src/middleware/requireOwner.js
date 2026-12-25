import { useOwnerSession } from '../services/admin/ownerSessions.js';
import { noteSeen } from '../services/seenLogins.js';
import { addressNotFound, HttpError } from '../utils/httpError.js';
import { readOwnerCookie } from '../utils/ownerCookie.js';
import { READ_METHODS } from './refuseOtherSites.js';
import { findRequestUser, refusePageOfAnotherAccount } from './requireAuth.js';

// Also for nobody logged in: a 401 would tell that something is here.
export async function requireOwner(req, res, next) {
  const { login, user } = await findRequestUser(req);
  if (user?.role !== 'OWNER_ADMIN') throw addressNotFound();
  refusePageOfAnotherAccount(req, user);
  noteSeen(login.loginId);
  req.userId = user.id;
  req.user = user;
  req.loginId = login.loginId;
  next();
}

export async function requireOwnerSession(req, res, next) {
  const token = readOwnerCookie(req);
  req.ownerSession = token && (await useOwnerSession(token, req.userId, req.loginId));
  if (!req.ownerSession) {
    throw new HttpError(403, 'Please confirm that it is you.', 'login');
  }
  next();
}

// Someone at an unlocked laptop can look, but changes nothing without a code from the phone.
export function requireFreshCode(req, res, next) {
  if (!READ_METHODS.includes(req.method) && !req.ownerSession.isFresh) {
    throw new HttpError(403, 'Please enter a new code.', 'code');
  }
  next();
}
