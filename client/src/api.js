export const LOGIN_NEEDED = 'login-needed';
export const ACCOUNT_CHANGED = 'account-changed';

const UNREACHABLE = 'Cannot reach the server. Please try again in a moment.';
const TOO_SLOW = 'The server took too long to answer. Please try again.';
const TIME_LIMIT = 10_000;

class ApiError extends Error {
  // field is the form field to blame, or null. status is 0 when the server did not answer.
  constructor(message, field, status) {
    super(message);
    this.field = field;
    this.status = status;
  }
}

// The account whose name is on the page. All tabs share one login cookie, so another tab can change
// the account while this page is open. The server then refuses this page's requests.
let accountId;

export function setAccountId(id) {
  accountId = id;
}

export async function api(path, { method = 'GET', body } = {}) {
  let response;
  let data;
  try {
    response = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(accountId && { 'X-Account-Id': accountId }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIME_LIMIT),
    });
    // 204 means success with no body to read.
    data = response.status === 204 ? null : await response.json();
  } catch (error) {
    // No answer, or one that is not JSON: when the server is down, the proxy answers instead.
    // Nothing is sent again by itself, because a save can have arrived although its answer did not.
    throw new ApiError(error.name === 'TimeoutError' ? TOO_SLOW : UNREACHABLE, null, 0);
  }

  if (response.ok) return data;

  const { field, message } = data.error;
  // Only a component can change what the page shows, so AuthContext listens for these events.
  if (response.status === 401) window.dispatchEvent(new Event(LOGIN_NEEDED));
  // Every other 409 names the field that is already in use.
  if (response.status === 409 && !field) window.dispatchEvent(new Event(ACCOUNT_CHANGED));
  throw new ApiError(message, field, response.status);
}
