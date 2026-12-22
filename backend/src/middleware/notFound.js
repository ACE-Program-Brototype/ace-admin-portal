import { HttpError } from '../utils/http.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'Not Found - ' + req.path));
}
