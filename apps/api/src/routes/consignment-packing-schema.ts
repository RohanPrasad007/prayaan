import { z } from 'zod';
import { packingLineSchema } from '../packing-plan.js';
import { packingProfileInputSchema } from '../packing-unit-input.js';

export const declareConsignmentPackingSchema = z.object({
  expectedConsignmentVersion: z.number().int().positive(),
  lines: z
    .array(
      z.object({
        orderItemId: z.uuid(),
        profileId: z.uuid(),
        profileVersion: z.number().int().positive(),
        quantity: packingLineSchema.shape.quantity,
        shipmentDeclaration: packingProfileInputSchema.optional(),
      }),
    )
    .min(1)
    .max(100),
});
