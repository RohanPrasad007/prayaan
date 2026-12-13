import { z } from 'zod';

export const updateBusinessProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(160),
});
