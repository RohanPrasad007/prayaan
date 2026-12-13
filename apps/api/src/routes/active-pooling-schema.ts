import { z } from 'zod';
export const activePoolPreviewSchema = z
  .object({
    fleetBusinessId: z.uuid(),
    tripId: z.uuid(),
    requestId: z.uuid(),
    operation: z.enum(['ADD', 'REMOVE', 'REPLAN']).default('ADD'),
    pendingStopIds: z
      .array(z.uuid())
      .min(1)
      .max(12)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'Pending stop IDs must be unique.',
      )
      .optional(),
  })
  .strict();
export const activePoolClaimSchema = activePoolPreviewSchema.extend({
  previewId: z.uuid(),
  expectedTripVersion: z.number().int().positive(),
  expectedCargoVersion: z.number().int().positive(),
  expectedFreightEstimateId: z.uuid(),
  physicalFitConfirmed: z.literal(true),
  operatorReviewNote: z.string().trim().max(1000).optional(),
});
export const poolTruckPreferenceSchema = z.object({
  fleetBusinessId: z.uuid(),
  acceptingMoreLoads: z.boolean(),
});
export const poolOpportunityVisibilitySchema = z.object({
  fleetBusinessId: z.uuid(),
  hidden: z.boolean(),
});
export const completePoolStopSchema = z.object({
  expectedTripVersion: z.number().int().positive(),
  evidenceId: z.uuid().optional(),
});
