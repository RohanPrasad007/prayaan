import { z } from 'zod';
import { packingProfileInputSchema } from '../packing-unit-input.js';

const uuid = z.uuid();

export const createPackingProfileSchema = z.object({
  sellerBusinessId: uuid,
  saleUnitCode: z.string().trim().min(1).max(30),
  name: z.string().trim().min(2).max(120),
  declaration: packingProfileInputSchema,
});

export const updatePackingProfileSchema = z.object({
  expectedVersion: z.number().int().positive(),
  name: z.string().trim().min(2).max(120).optional(),
  declaration: packingProfileInputSchema,
});
