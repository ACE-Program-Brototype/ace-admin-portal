import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function notFound(req, res, next) {
  next(new HttpError(HTTP_STATUS.NOT_FOUND, 'Not Found - ' + req.path));
}
