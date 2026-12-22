import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    const message = result.error.issues[0]?.message || MESSAGES.COMMON.VALIDATION_FAILED;
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message,
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message
      }))
    });
  }

  req.body = result.data;
  next();
};
