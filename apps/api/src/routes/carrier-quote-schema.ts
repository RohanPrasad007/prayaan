import { z } from 'zod';

export const carrierQuoteSchema = z.object({
  amountMinor: z.string().regex(/^[1-9][0-9]{0,11}$/),
  terms: z.string().trim().min(5).max(2000),
  expiresAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(5).max(500).optional(),
});
