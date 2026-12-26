import { verifyAccessToken } from '../utils/jwt.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';
import { ROLES } from '../constants/roles.js';

const getTokenFromCookie = (cookieHeader = '', cookieName) => {
  const match = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));

  return match ? decodeURIComponent(match.slice(cookieName.length + 1)) : null;
};

export const protectStudent = (req, res, next) => {
  const cookieName = process.env.STUDENT_TOKEN_COOKIE || 'studentToken';
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const cookieToken =
    req.cookies?.[cookieName] || getTokenFromCookie(req.headers.cookie, cookieName);
  const token = bearerToken || cookieToken;

  if (!token) {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: MESSAGES.AUTH.TOKEN_REQUIRED
    });
  }

  try {
    const decoded = verifyAccessToken(token);

    if (decoded.role !== ROLES.STUDENT) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: MESSAGES.AUTH.UNAUTHORIZED_STUDENT
      });
    }

    req.student = decoded;
    return next();
  } catch {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: MESSAGES.AUTH.INVALID_TOKEN
    });
  }
};
