import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';
import { ROLES } from '../constants/roles.js';
import { logger } from '../utils/logger.js';

export function createStudentAuthService(students, tokens, passwords) {
  return {
    async login({ email, password }) {
      const normalizedEmail = email.trim().toLowerCase();
      const student = await students.findByEmail(normalizedEmail);
      if (!student || !student.password || !await passwords.compare(password, student.password)) {
        logger.warn('Student login failed');
        throw new HttpError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.AUTH.INVALID_CREDENTIALS);
      }

      const token = tokens.sign({
        id: student._id,
        email: student.email,
        aceId: student.aceId,
        role: ROLES.STUDENT
      });

      logger.success('Student login succeeded');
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
    }
  };
}
