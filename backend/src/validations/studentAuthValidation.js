import { z } from 'zod';
import { MESSAGES } from '../constants/messages.js';

export const studentLoginSchema = z.object({
  email: z
    .string({ required_error: MESSAGES.AUTH.EMAIL_REQUIRED })
    .trim()
    .min(1, MESSAGES.AUTH.EMAIL_REQUIRED)
    .email(MESSAGES.AUTH.INVALID_EMAIL)
    .toLowerCase(),
  password: z
    .string({ required_error: MESSAGES.AUTH.PASSWORD_REQUIRED })
    .min(1, MESSAGES.AUTH.PASSWORD_REQUIRED)
});
