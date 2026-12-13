import { z } from 'zod';

export const reportDriverIncidentSchema = z.object({
  category: z.string().min(2).max(80),
  description: z.string().min(5).max(4000),
  evidenceIds: z
    .array(z.uuid())
    .max(5)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      'Evidence IDs must be unique',
    )
    .default([]),
});

export const incidentUpdateSchema = z.object({
  message: z.string().trim().min(2).max(4000),
});
