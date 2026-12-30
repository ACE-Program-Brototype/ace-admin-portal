import { asyncHandler, HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function authMiddleware(auth, access) {
  const protectAdmin = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.split(' ')[1] : undefined;
    req.user = await auth.authenticate(token);
    next();
  });

  function requireSuperAdmin(req, res, next) {
    if (!req.user) throw new HttpError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required.');
    if (!access.isSuperAdmin(req.user)) {
      throw new HttpError(HTTP_STATUS.FORBIDDEN, 'Access denied: Super Administrator privileges are required for this action.');
    }
    next();
  }

  return { protectAdmin, requireSuperAdmin };
}
