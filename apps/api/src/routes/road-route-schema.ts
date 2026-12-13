import { z } from 'zod';
export const roadPreviewInput = z.object({
  expectedTripVersion: z.number().int().positive(),
  stops: z
    .array(
      z.object({
        kind: z.enum(['PICKUP', 'DROP', 'WAYPOINT']),
        splitDropId: z.uuid().optional(),
        address: z.record(z.string(), z.unknown()),
      }),
    )
    .min(2)
    .max(6),
  legs: z
    .array(z.object({ consignmentIds: z.array(z.uuid()).min(1).max(100) }))
    .min(1)
    .max(5),
});
export const roadCommitInput = roadPreviewInput.extend({
  vehicleId: z.uuid(),
  rateCardId: z.uuid().optional(),
  operatorReviewConfirmed: z.literal(true),
  operatorReviewNote: z.string().trim().max(1000).optional(),
  cargoFitReview: z
    .object({
      confirmed: z.literal(true),
      note: z.string().trim().max(1000).optional(),
    })
    .optional(),
});
