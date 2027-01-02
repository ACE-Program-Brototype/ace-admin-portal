import { HttpError } from './http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function persistenceError(error) {
  if (error.name === 'CastError' && error.kind === 'ObjectId') {
    return new HttpError(HTTP_STATUS.BAD_REQUEST, 'Resource not found: Invalid ID format');
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0];
    return new HttpError(HTTP_STATUS.CONFLICT, field ? 'Duplicate value entered for ' + field : 'Duplicate key error');
  }
  if (error.name === 'ValidationError') {
    const messages = Object.entries(error.errors).map(([field, item]) =>
      item.kind === 'required' ? item.message : 'Invalid ' + field);
    return new HttpError(HTTP_STATUS.BAD_REQUEST, messages.join(', '));
  }
  return null;
}
