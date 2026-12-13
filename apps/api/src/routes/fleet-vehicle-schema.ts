import { z } from 'zod';

export const vehicleBodyCodeSchema = z.enum([
  'CLOSED_CONTAINER',
  'OPEN_BODY',
  'HIGH_SIDE',
  'FLATBED',
  'REFRIGERATED',
  'TARPAULIN',
  'TANKER',
  'TIPPER',
  'CAR_CARRIER',
  'LOW_BED',
  'LIVESTOCK',
  'THREE_WHEELER',
  'TWO_WHEELER',
  'HAND_CART',
  'CYCLE_RICKSHAW',
  'CONTAINER',
  'OPEN_TRAILER',
]);
export const vehicleFuelSchema = z.enum([
  'DIESEL',
  'CNG',
  'PETROL',
  'ELECTRIC',
  'HYBRID',
  'MANUAL',
  'OTHER',
]);

export const cargoLengthSchema = z
  .number()
  .positive()
  .max(999999.99)
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
    'Use metres with at most two decimal places',
  );
export const completeVehicleLengthSchema = z.strictObject({
  maxCargoLengthM: cargoLengthSchema,
  auditNote: z.string().trim().min(20).max(1000),
  measuredAndReviewed: z.literal(true),
});

export const createFleetVehicleSchema = z.object({
  ownerBusinessId: z.uuid(),
  vehicleModelId: z.uuid().optional(),
  registrationNumber: z.string().trim().min(5).max(20),
  bodyType: z.string().trim().min(2).max(80),
  bodyTypeCode: vehicleBodyCodeSchema.optional(),
  fuelType: vehicleFuelSchema.optional(),
  payloadKg: z.number().positive(),
  volumeM3: z.number().positive(),
  packageCapacity: z.number().positive(),
  refrigerated: z.boolean().default(false),
  hazmatPermitted: z.boolean().default(false),
  maxCargoLengthM: cargoLengthSchema,
});

export const updateFleetVehicleSchema = z
  .object({
    bodyType: z.string().trim().min(2).max(80).optional(),
    bodyTypeCode: vehicleBodyCodeSchema.nullable().optional(),
    fuelType: vehicleFuelSchema.nullable().optional(),
    payloadKg: z.number().positive().optional(),
    volumeM3: z.number().positive().optional(),
    packageCapacity: z.number().positive().optional(),
    vehicleModelId: z.uuid().nullable().optional(),
    refrigerated: z.boolean().optional(),
    hazmatPermitted: z.boolean().optional(),
    maxCargoLengthM: z.number().positive().nullable().optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required',
  );

export const fleetVehicleAvailabilitySchema = z.object({
  status: z.enum(['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE']),
});
