export const MESSAGES = Object.freeze({
  AUTH: {
    LOGIN_SUCCESS: 'Login successful',
    LOGOUT_SUCCESS: 'Logout successful',
    INVALID_CREDENTIALS: 'Invalid email or password',
    EMAIL_REQUIRED: 'Email is required',
    INVALID_EMAIL: 'Please provide a valid email address',
    PASSWORD_REQUIRED: 'Password is required',
    INVALID_LOGIN_INPUT: 'Invalid login credentials',
    TOKEN_REQUIRED: 'Access denied. No authentication token provided.',
    INVALID_TOKEN: 'Invalid or expired authentication token.',
    UNAUTHORIZED_STUDENT: 'Unauthorized: Student access required.'
  },
  COMMON: {
    INTERNAL_SERVER_ERROR: 'Internal Server Error',
    INVALID_ID_FORMAT: 'Resource not found: Invalid ID format',
    DUPLICATE_KEY: 'Duplicate key error',
    VALIDATION_FAILED: 'Validation failed'
  }
});

