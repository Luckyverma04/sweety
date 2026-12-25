export const LOGIN_NEEDED = 'login-needed';
export const ACCOUNT_CHANGED = 'account-changed';

// Where the API is, when it is not behind the same address as the page. Vite writes it into the app
// while building, and vite.config.js stops the build when it is wrong. Usually empty.
const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');

const UNREACHABLE = 'Cannot reach the server. Please try again in a moment.';
const TOO_SLOW = 'The server took too long to answer. Please try again.';
const COOKIE_BLOCKED =
  'Your browser blocked the login cookie of this site, so you are not logged in. Allow cookies ' +
  'for this site, or try a normal window or another browser, then log in again.';
const TIME_LIMIT = 10_000;
// A free hosted server sleeps when nobody uses it, and needs about a minute to wake up.
const WAKE_TRY_LIMIT = 35_000;
const WAKE_PAUSE = 2_000;
const WAKE_GIVE_UP = 90_000;

class ApiError extends Error {
  // field is the form field to blame, or null. status is 0 when the server did not answer.
  constructor(message, field, status, isMaybeWaking = false) {
    super(message);
    this.field = field;
    this.status = status;
    this.isMaybeWaking = isMaybeWaking;
  }
}

// The account whose name is on the page. All tabs share one login cookie, so another tab can change
// the account while this page is open. The server then refuses this page's requests.
let accountId;

export function setAccountId(id) {
  accountId = id;
}

// True only while the person on the page has said yes to counting.
let isSharingUsage = false;

export function setSharingUsage(isSharing) {
  isSharingUsage = isSharing;
}

// Every request goes out through here. The login cookie is sent to another address only when asked.
function request(path, options) {
  return fetch(API_URL + path, { ...options, ...(API_URL && { credentials: 'include' }) });
}

// Tells the server one thing from its list. Nothing waits for it and nothing comes of a failure.
// Not through api(), because a 401 or 409 there logs out or reloads the page.
export function sendEvent(name, detail) {
  if (!isSharingUsage) return;
  request('/api/events', {
    method: 'POST',
    // So it arrives also when the page is left at once.
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      ...(accountId && { 'X-Account-Id': accountId }),
    },
    body: JSON.stringify({ name, detail }),
  }).catch(() => {});
}

export async function api(path, { method = 'GET', body, timeLimit = TIME_LIMIT } = {}) {
  let response;
  let data;
  try {
    response = await request(path, {
      method,
      headers: {
        // Left out without a body when the API is elsewhere: there it costs one more request.
        ...((!API_URL || body !== undefined) && { 'Content-Type': 'application/json' }),
        ...(accountId && { 'X-Account-Id': accountId }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeLimit),
    });
    // 204 means success with no body to read.
    data = response.status === 204 ? null : await response.json();
  } catch (error) {
    // No answer, or one that is not JSON: when the server is down, the proxy answers instead.
    // Nothing is sent again here, because a save can have arrived although its answer did not.
    const isTooSlow = error.name === 'TimeoutError';
    // A server that wakes up is slow, or something in front of it answers with a page. 502 is not
    // one of these: Vite sends it at once when the local API is not running.
    // From another address, a page like that has no CORS headers, so it looks like no answer.
    const isMaybeWaking =
      isTooSlow || (response === undefined ? API_URL !== '' : response.status !== 502);
    throw new ApiError(isTooSlow ? TOO_SLOW : UNREACHABLE, null, 0, isMaybeWaking);
  }

  if (response.ok) return data;

  const { field, message } = data.error;
  // Only a component can change what the page shows, so AuthContext listens for these events.
  if (response.status === 401) window.dispatchEvent(new Event(LOGIN_NEEDED));
  // Every other 409 names the field that is already in use.
  if (response.status === 409 && !field) window.dispatchEvent(new Event(ACCOUNT_CHANGED));
  throw new ApiError(message, field, response.status);
}

// Asks for something that only the new cookie of a login can open. From another address a browser can
// keep that cookie out although the login succeeded, and the person has to be told.
export async function confirmLogin(path) {
  try {
    return await api(path);
  } catch (error) {
    const isRefused = error.status === 401 || error.field === 'login';
    if (API_URL && isRefused) error.message = COOKIE_BLOCKED;
    throw error;
  }
}

// The console has a second cookie. Behind one address it cannot be lost, so nothing is asked.
export async function confirmOwnerCookie() {
  if (API_URL) await confirmLogin('/api/admin/session');
}

// Only for the first question of a visit, who is logged in. It waits for a server that is waking up.
// It changes nothing, so it can be asked again. A request that changes data is never repeated.
export async function getFirstProfile() {
  const end = Date.now() + WAKE_GIVE_UP;
  for (;;) {
    try {
      // The last try gets only the time that is left.
      const timeLimit = Math.min(WAKE_TRY_LIMIT, end - Date.now());
      return await api('/api/auth/me', { timeLimit });
    } catch (error) {
      const isTooLate = Date.now() + WAKE_PAUSE >= end;
      if (!error.isMaybeWaking || isTooLate) throw error;
      await new Promise((resolve) => setTimeout(resolve, WAKE_PAUSE));
    }
  }
}
