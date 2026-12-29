import { findStudentByEmail } from '../repositories/studentRepository.js';
import { comparePassword } from '../utils/password.js';
import { generateAccessToken } from '../utils/jwt.js';
import { createError } from '../utils/createError.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';
import { ROLES } from '../constants/roles.js';
import { logger } from '../utils/logger.js';

export const loginStudentService = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const student = await findStudentByEmail(normalizedEmail);
  if (!student || !student.password) {
    logger.warn(`[Student Auth] Failed login attempt for email: ${normalizedEmail}`);
    throw createError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.AUTH.INVALID_CREDENTIALS);
  }

  const isMatch = await comparePassword(password, student.password);
  if (!isMatch) {
    logger.warn(`[Student Auth] Failed login attempt (invalid password) for email: ${normalizedEmail}`);
    throw createError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.AUTH.INVALID_CREDENTIALS);
  }

  const token = generateAccessToken({
    id: student._id,
    email: student.email,
    aceId: student.aceId,
    role: ROLES.STUDENT
  });

  logger.success(`[Student Auth] Student login successful for email: ${normalizedEmail}`);

  return {
    token,
    data: {
      id: student._id,
      aceId: student.aceId,
      name: student.name,
      batch: student.batch,
      stack: student.stack,
      email: student.email,
      github: student.github,
      linkedin: student.linkedin,
      photoUrl: student.photoUrl,
      resumeUrl: student.resumeUrl,
      role: ROLES.STUDENT
    }
  };
};
