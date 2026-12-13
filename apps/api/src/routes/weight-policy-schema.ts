import { z } from 'zod';

export const proposeWeightPolicySchema = z.object({
  businessId: z.uuid(),
  orderedToLoadedBp: z.number().int().min(0).max(10000),
  loadedToUnloadedBp: z.number().int().min(0).max(10000),
});
export const approveWeightPolicySchema = z.object({ businessId: z.uuid() });
