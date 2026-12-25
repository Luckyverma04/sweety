export class HttpError extends Error {
  // field is the form field to blame, or null when there is none.
  constructor(status, message, field = null) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

// Also what the admin addresses answer to anyone but the owner, so that they look like no address.
export function addressNotFound() {
  return new HttpError(404, 'This address does not exist.');
}

export function check(isValid, field, message) {
  if (!isValid) throw new HttpError(400, message, field);
}
