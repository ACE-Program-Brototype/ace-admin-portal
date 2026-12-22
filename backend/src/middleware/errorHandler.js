import { HttpError } from '../utils/http.js';
import { logger } from '../utils/logger.js';

export function publicError(error) {
  if (error instanceof HttpError) return error;
  if (error.name === 'CastError' && error.kind === 'ObjectId') {
    return new HttpError(400, 'Resource not found: Invalid ID format');
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0];
    return new HttpError(409, field ? 'Duplicate value entered for ' + field : 'Duplicate key error');
  }
  if (error.name === 'ValidationError') {
    const messages = Object.entries(error.errors).map(([field, item]) =>
      item.kind === 'required' ? item.message : 'Invalid ' + field);
    return new HttpError(400, messages.join(', '));
  }
  if (error.type === 'entity.parse.failed') return new HttpError(400, 'Invalid JSON');
  if (error.type === 'entity.too.large') return new HttpError(413, 'Request too large');
  return new HttpError(500, 'Internal Server Error');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, message, errors } = publicError(error);
  if (status >= 500) logger.error('Request failed', { status, requestId: req.id });
  res.status(status).json({ success: false, message, errors });
}
