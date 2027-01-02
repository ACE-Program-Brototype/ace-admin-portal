import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';

export function studentAuthController(service, { cookieName, maxAge, isProduction }) {
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax'
  };

  return {
    async loginStudent(req, res) {
      const { token, data } = await service.login(req.body ?? {});
      res.cookie(cookieName, token, { ...cookieOptions, maxAge });
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: MESSAGES.AUTH.LOGIN_SUCCESS,
        token,
        data
      });
    },
    logoutStudent(req, res) {
      res.clearCookie(cookieName, cookieOptions);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: MESSAGES.AUTH.LOGOUT_SUCCESS
      });
    }
  };
}
