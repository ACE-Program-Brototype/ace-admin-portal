import { z } from 'zod';
import { isWebUrl } from '../utils/isWebUrl.js';

const projectLink = z.string().trim().refine(isWebUrl, {
  message: 'Enter a valid HTTP or HTTPS URL without credentials.'
}).nullish();

export const createProjectSchema = z.object({
  name: z.string(),
  description: z.string().trim().min(6, 'Description must be at least 6 characters.'),
  status: z.string().nullish(),
  github: projectLink,
  liveLink: projectLink,
  explanationLink: projectLink
});
