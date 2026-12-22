import { asyncHandler, HttpError } from '../utils/http.js';

export function authMiddleware(auth, access) {
  const protectAdmin = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.split(' ')[1] : undefined;
    req.user = await auth.authenticate(token);
    next();
  });

  function requireSuperAdmin(req, res, next) {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    if (!access.isSuperAdmin(req.user)) {
      throw new HttpError(403, 'Access denied: Super Administrator privileges are required for this action.');
    }
    next();
  }

  return { protectAdmin, requireSuperAdmin };
}
