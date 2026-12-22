import { persistenceError } from '../utils/persistenceError.js';
import { HttpError } from '../utils/http.js';
import { logger } from '../utils/logger.js';

export function publicError(error) {
  if (error instanceof HttpError) return error;
  if (error.type === 'entity.parse.failed') return new HttpError(400, 'Invalid JSON');
  if (error.type === 'entity.too.large') return new HttpError(413, 'Request too large');
  return persistenceError(error) ?? new HttpError(500, 'Internal Server Error');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, message, errors } = publicError(error);
  if (status >= 500) logger.error('Request failed', { status, requestId: req.id });
  res.status(status).json({ success: false, message, errors });
}
