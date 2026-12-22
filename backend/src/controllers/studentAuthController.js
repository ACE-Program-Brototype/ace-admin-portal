import { loginStudentService } from '../services/studentAuthService.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';


const isProduction = process.env.NODE_ENV === 'production';

// @desc    Student login with email & password
// @route   POST /api/auth/students/login
// @access  Public
export const loginStudent = async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    const { token, data } = await loginStudentService({ email, password });

    res.cookie(process.env.STUDENT_TOKEN_COOKIE || 'studentToken', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: Number(process.env.COOKIE_MAX_AGE) || 7 * 24 * 60 * 60 * 1000
    });

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.AUTH.LOGIN_SUCCESS,
      token,
      data
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    return next(error);
  }
};

// @desc    Student logout (clears auth cookie)
// @route   POST /api/auth/students/logout
// @access  Public
export const logoutStudent = (req, res) => {
  res.clearCookie(process.env.STUDENT_TOKEN_COOKIE || 'studentToken', {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax'
  });

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    message: MESSAGES.AUTH.LOGOUT_SUCCESS
  });
};
