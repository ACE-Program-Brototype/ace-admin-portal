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
  },
  STUDENT: {
    PROFILE_FETCH_SUCCESS: 'Profile fetched successfully',
    PROFILE_UPDATE_SUCCESS: 'Profile updated successfully',
    PROFILE_NOT_FOUND: 'Student profile not found',
    PROFILE_UPDATE_EMPTY: 'Provide at least one editable field or photo to update',
    PROFILE_NON_EDITABLE: 'Fields email, aceId, name, batch, and stack cannot be edited',
    INVALID_URL: 'Please provide a valid http or https URL',
    URL_TOO_LONG: 'URL must be at most 2048 characters',
    PHOTO_NOT_CONFIGURED: 'Photo uploads are not configured yet.',
    PHOTO_UPLOAD_FAILED: 'Photo upload failed. Please try again.',
    RESUME_NOT_CONFIGURED: 'Resume uploads are not configured yet.',
    RESUME_UPLOAD_FAILED: 'Resume upload failed. Please try again.',
    RESUME_NOT_FOUND: 'No resume uploaded',
    RESUME_DELETE_SUCCESS: 'Resume deleted successfully'
  }
});

