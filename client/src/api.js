export const LOGIN_NEEDED = 'login-needed';

const UNREACHABLE = 'Cannot reach the server. Please try again in a moment.';

class ApiError extends Error {
  // field is the form field to blame, or null. status is 0 when the server did not answer.
  constructor(message, field, status) {
    super(message);
    this.field = field;
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let response;
  let data;
  try {
    response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    // 204 means success with no body to read.
    data = response.status === 204 ? null : await response.json();
  } catch {
    // No answer, or one that is not JSON: when the server is down, the proxy answers instead.
    throw new ApiError(UNREACHABLE, null, 0);
  }

  if (response.ok) return data;

  // Only a component can change what the page shows, so AuthContext listens for this event.
  if (response.status === 401) window.dispatchEvent(new Event(LOGIN_NEEDED));
  throw new ApiError(data.error.message, data.error.field, response.status);
}
