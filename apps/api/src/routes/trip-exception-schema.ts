import { z } from 'zod';

export const reportTripExceptionSchema = z.object({
  kind: z.enum(['BREAKDOWN', 'DRIVER_UNAVAILABLE', 'DELAY', 'SAFETY', 'OTHER']),
  description: z.string().trim().min(10).max(2000),
});

export const resolveTripExceptionSchema = z.object({
  note: z.string().trim().min(10).max(2000),
});

export const rejectTripChangeSchema = z.object({
  reason: z.string().trim().min(10).max(500),
});
