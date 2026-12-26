import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string(),
  description: z.string(),
  status: z.string().nullish(),
  github: z.string().nullish(),
  liveLink: z.string().nullish(),
  explanationLink: z.string().nullish(),
  coverImageUrl: z.string().nullish(),
  coverImagePublicId: z.string().nullish(),
  screenshots: z.array(z.object({
    url: z.string(),
    publicId: z.string().nullish()
  })).nullish()
});
