import { z } from 'zod';
import { bookingLocation } from '../booking-location-schema.js';

export const measuredConsignmentReadySchema = z.object({
  mode: z.literal('MEASURED').optional(),
  origin: bookingLocation.optional(),
  expectedConsignmentVersion: z.number().int().positive().optional(),
  expectedPackingVersion: z.number().int().positive().optional(),
  weightKg: z.number().positive(),
  volumeM3: z.number().positive(),
  packageEquivalent: z.number().positive(),
  packageCount: z.number().int().positive(),
  requiredBodyType: z.string().trim().min(2).max(80).nullable().optional(),
  requiresRefrigeration: z.boolean().default(false),
  isHazmat: z.boolean().default(false),
  maxPackageLengthM: z.number().positive().nullable().optional(),
});
export const profileConsignmentReadySchema = z.strictObject({
  mode: z.literal('PROFILE'),
  expectedConsignmentVersion: z.number().int().positive(),
  expectedPackingVersion: z.number().int().positive(),
  sellerConfirmed: z.literal(true),
  requiredBodyType: z.string().trim().min(2).max(80).nullable(),
  requiresRefrigeration: z.boolean(),
  isHazmat: z.boolean(),
});
export const consignmentReadySchema = z.union([
  profileConsignmentReadySchema,
  measuredConsignmentReadySchema,
]);
