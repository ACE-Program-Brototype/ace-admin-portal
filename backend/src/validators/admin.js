import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export const validateAdminPassword = (password) => {
  if (!password || typeof password !== 'string') {
    return { isValid: false, message: 'Password is required' };
  }
  if (password.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long' };
  }
  if (/\s/.test(password)) {
    return { isValid: false, message: 'Password must not contain any spaces' };
  }
  if (!/[a-z]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one lowercase letter' };
  }
  if (!/[A-Z]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one uppercase letter' };
  }
  if (!/[0-9]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one number' };
  }
  if (!/[^a-zA-Z0-9\s]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one special character' };
  }
  return { isValid: true };
};

export function checkPassword(password) {
  const result = validateAdminPassword(password);
  if (!result.isValid) throw new HttpError(HTTP_STATUS.BAD_REQUEST, result.message);
}

export function normalizeEmail(value) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Email address is required');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Please provide a valid email address');
  }
  return email;
}

const allowedSort = ['createdAt', 'name', 'email', 'role'].flatMap(field => [field, '-' + field]);

export function parseAdminList({ page, limit, status, search, sort }) {
  return {
    page: Math.max(1, parseInt(page, 10) || 1),
    limit: Math.min(100, Math.max(1, parseInt(limit, 10) || 10)),
    status, search: search?.trim(), sort: allowedSort.includes(sort) ? sort : '-createdAt'
  };
}
