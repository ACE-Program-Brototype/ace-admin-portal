import { z } from 'zod';
import { MESSAGES } from '../constants/messages.js';

const NON_EDITABLE_FIELDS = new Set(['email', 'aceId', 'name', 'batch', 'stack']);
const EDITABLE_FIELDS = new Set(['github', 'linkedin']);

const optionalWebUrl = z
  .string({ error: 'URL must be a string' })
  .trim()
  .max(2048, MESSAGES.STUDENT.URL_TOO_LONG)
  .refine((val) => {
    if (val === '') return true;
    try {
      const url = new URL(val);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  }, MESSAGES.STUDENT.INVALID_URL)
  .transform((val) => (val === '' ? undefined : val));

export const updateStudentProfileSchema = z
  .object({
    github: optionalWebUrl.optional(),
    linkedin: optionalWebUrl.optional()
  })
  .catchall(z.unknown())
  .superRefine((data, ctx) => {
    const extraKeys = Object.keys(data).filter((key) => !EDITABLE_FIELDS.has(key));
    if (extraKeys.length === 0) return;

    const hasNonEditable = extraKeys.some((key) => NON_EDITABLE_FIELDS.has(key));
    ctx.addIssue({
      code: 'custom',
      path: [extraKeys[0]],
      message: hasNonEditable
        ? MESSAGES.STUDENT.PROFILE_NON_EDITABLE
        : `Invalid profile field: ${extraKeys[0]}`
    });
  })
  .transform((data) => {
    const cleaned = {};
    if (Object.hasOwn(data, 'github')) cleaned.github = data.github;
    if (Object.hasOwn(data, 'linkedin')) cleaned.linkedin = data.linkedin;
    return cleaned;
  });
