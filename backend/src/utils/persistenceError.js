import { HttpError } from './http.js';

export function persistenceError(error) {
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
  return null;
}
