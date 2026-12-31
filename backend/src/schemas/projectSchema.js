import { z } from 'zod';
import { PROJECT_STATUS } from '../models/Project.js';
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

const editableLink = z.preprocess(
  value => typeof value === 'string' && !value.trim() ? null : value,
  projectLink
);

const screenshotIds = z.preprocess(value => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}, z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(5));

export const updateProjectSchema = createProjectSchema.extend({
  name: z.string().trim().min(1, 'Enter a project name.'),
  status: z.string().trim().toUpperCase().transform(value => value.replaceAll('-', '_'))
    .pipe(z.enum(PROJECT_STATUS)),
  github: editableLink,
  liveLink: editableLink,
  explanationLink: editableLink,
  removeScreenshotIds: screenshotIds,
  expectedVersion: z.union([
    z.number(),
    z.string().regex(/^(0|[1-9]\d*)$/).transform(Number)
  ]).pipe(z.number().int().nonnegative())
}).partial().strict();
