import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';
import { ROLES } from '../constants/roles.js';

function getTokenFromCookie(cookieHeader = '', cookieName) {
  const match = cookieHeader
    .split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${cookieName}=`));
  return match ? decodeURIComponent(match.slice(cookieName.length + 1)) : null;
}

export function studentAuthMiddleware(tokens, cookieName = 'studentToken') {
  return function protectStudent(req, res, next) {
    const bearerToken = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
    const cookieToken = req.cookies?.[cookieName] || getTokenFromCookie(req.headers.cookie, cookieName);
    const token = bearerToken || cookieToken;
    if (!token) {
      return next(new HttpError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.AUTH.TOKEN_REQUIRED));
    }

    try {
      const decoded = tokens.verify(token);
      if (decoded.role !== ROLES.STUDENT) {
        return next(new HttpError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED_STUDENT));
      }
      req.student = decoded;
      return next();
    } catch {
      return next(new HttpError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.AUTH.INVALID_TOKEN));
    }
  };
}
