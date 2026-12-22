export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function assertId(id, message) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new HttpError(400, message);
}
