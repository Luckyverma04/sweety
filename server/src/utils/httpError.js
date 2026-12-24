export class HttpError extends Error {
  // field is the form field to blame, or null when there is none.
  constructor(status, message, field = null) {
    super(message);
    this.status = status;
    this.field = field;
  }
}
