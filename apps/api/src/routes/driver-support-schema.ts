import { z } from 'zod';

export const createDriverSupportRequest = z.object({
  clientRequestId: z.uuid(),
  tripId: z.uuid().optional(),
  category: z.enum(['general', 'breakdown', 'weighbridge', 'documentation']),
  subject: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10).max(4000),
});
