import { z } from 'zod';

export const proposeWeightAdjustmentSchema = z.object({
  businessId: z.uuid(),
  loadEventId: z.uuid(),
  amountMinor: z.string().regex(/^-?(0|[1-9]\d{0,14})$/),
  reason: z.string().trim().min(10).max(1000),
}).strict();
export const approveWeightAdjustmentSchema = z.object({ businessId: z.uuid() }).strict();
export const disputeWeightAdjustmentSchema = z.object({
  businessId: z.uuid(), note: z.string().trim().min(10).max(1000),
}).strict();
