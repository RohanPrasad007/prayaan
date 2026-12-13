import { z } from 'zod';
import { roadPreviewInput } from './road-route-schema.js';
export const capacityHoldInput = roadPreviewInput
  .omit({ expectedTripVersion: true })
  .extend({
    businessId: z.uuid(),
    vehicleId: z.uuid(),
    cargoVersion: z.number().int().positive(),
    packingVersion: z.number().int().positive(),
    plannedStartAt: z.iso.datetime({ offset: true }),
    plannedEndAt: z.iso.datetime({ offset: true }),
    operatorReviewConfirmed: z.literal(true),
    operatorReviewNote: z.string().trim().max(1000).optional(),
  })
  .superRefine((v, c) => {
    if (v.legs.length !== v.stops.length - 1)
      c.addIssue({
        code: 'custom',
        path: ['legs'],
        message: 'Provide one cargo leg per adjacent stop.',
      });
    const n = Date.parse(v.plannedEndAt) - Date.parse(v.plannedStartAt);
    if (n <= 0 || n > 90 * 86400000)
      c.addIssue({
        code: 'custom',
        path: ['plannedEndAt'],
        message: 'Choose an increasing window of at most 90 days.',
      });
  });
export const capacityHoldReleaseInput = z.object({
  businessId: z.uuid(),
  holdId: z.uuid(),
});
export const capacityHoldResult = z.object({
  data: z.object({
    requestId: z.uuid(),
    businessId: z.uuid(),
    cargoVersion: z.number().int().positive(),
    packingVersion: z.number().int().positive().nullable(),
    hold: z
      .object({
        id: z.uuid(),
        vehicleId: z.uuid(),
        plannedStartAt: z.string(),
        plannedEndAt: z.string(),
        expiresAt: z.string(),
        state: z.enum(['ACTIVE', 'EXPIRED', 'STALE', 'RELEASED', 'CONSUMED']),
        tripId: z.uuid().nullable(),
        checkedAt: z.string(),
        cargoVersion: z.number().int().positive(),
        packingVersion: z.number().int().positive(),
      })
      .nullable(),
  }),
});
