import { z } from 'zod';
import { savedLocationSelection } from '../operational-location-snapshot.js';

const city = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .transform((value) => value.toLowerCase().replace(/\s+/g, ' '));
const coordinate = z.object({
  latitude: z.number().finite().min(5).max(39),
  longitude: z.number().finite().min(67).max(99),
});

const legacyFleetCorridorSchema = z
  .object({
    fleetBusinessId: z.uuid(),
    originCity: city,
    destinationCity: city,
    originCoordinate: coordinate.optional(),
    destinationCoordinate: coordinate.optional(),
    radiusM: z.number().int().min(1000).max(200000).default(50000),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.originCoordinate) === Boolean(value.destinationCoordinate),
    { message: 'Both corridor coordinates are required together' },
  );

export const canonicalFleetCorridorSchema = z
  .strictObject({
    fleetBusinessId: z.uuid(),
    origin: savedLocationSelection,
    destination: savedLocationSelection,
    radiusM: z.number().int().min(1000).max(200000).default(50000),
  })
  .refine((v) => v.origin.locationId !== v.destination.locationId, {
    message: 'Choose two distinct operating bases',
  });
export const createFleetCorridorSchema = z.union([
  canonicalFleetCorridorSchema,
  legacyFleetCorridorSchema,
]);
export const reviseFleetCorridorSchema =
  canonicalFleetCorridorSchema.safeExtend({
    expectedVersion: z.number().int().positive(),
  });
