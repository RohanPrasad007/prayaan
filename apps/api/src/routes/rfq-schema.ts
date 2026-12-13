import { z } from 'zod';
import { savedLocationSelection } from '../operational-location-snapshot.js';

const uuid = z.uuid();
const quantity = z.number().positive().max(1_000_000_000).multipleOf(0.0001);
const unitCode = z.enum([
  'KG',
  'TONNE',
  'MT',
  'QUINTAL',
  'LITRE',
  'PIECE',
  'BAG',
  'BOX',
  'CARTON',
]);

export const createRfqSchema = z.object({
  buyerBusinessId: uuid,
  responseDueAt: z.iso.datetime({ offset: true }),
  destination: savedLocationSelection.optional(),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(180),
        commodityId: uuid.optional(),
        lotId: uuid.optional(),
        quantity,
        unitCode,
        specifications: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    .min(1)
    .max(50),
});

export const submitRfqBidSchema = z.object({
  sellerBusinessId: uuid,
  validUntil: z.iso.datetime({ offset: true }),
  origin: savedLocationSelection.optional(),
  items: z
    .array(
      z.object({
        rfqItemId: uuid,
        quantity,
        unitPriceMinor: z.number().int().nonnegative().safe(),
      }),
    )
    .min(1)
    .max(50),
});
