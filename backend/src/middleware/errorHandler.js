import { persistenceError } from '../utils/persistenceError.js';
import { HttpError } from '../utils/http.js';
import { logger } from '../utils/logger.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function publicError(error) {
  if (error instanceof HttpError) return error;
  if (error.type === 'entity.parse.failed') return new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid JSON');
  if (error.type === 'entity.too.large') return new HttpError(HTTP_STATUS.PAYLOAD_TOO_LARGE, 'Request too large');
  return persistenceError(error) ?? new HttpError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Internal Server Error');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, message, errors } = publicError(error);
  if (status >= HTTP_STATUS.INTERNAL_SERVER_ERROR) logger.error('Request failed', { status, requestId: req.id });
  res.status(status).json({ success: false, message, errors });
}
