import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().min(1).max(max).nullable().optional();
export const locationFields = z.object({
  label: z.string().trim().min(2).max(180),
  city: z.string().trim().min(2).max(100),
  state: optionalText(100),
  district: optionalText(100),
  locality: optionalText(120),
  pinCode: z.string().regex(/^\d{6}$/).nullable().optional(),
  addressLine: optionalText(500),
  building: optionalText(120),
  gate: optionalText(120),
  landmark: optionalText(180),
  instructions: optionalText(500),
  latitude: z.number().finite().min(5).max(39).multipleOf(0.000001).nullable().optional(),
  longitude: z.number().finite().min(67).max(99).multipleOf(0.000001).nullable().optional(),
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null),
  { message: 'Latitude and longitude must be supplied together' });

export const createBusinessLocationSchema = z.object({
  kind: z.enum(['PICKUP_GATE', 'DELIVERY_GATE', 'OPERATING_BASE', 'OTHER']),
  ...locationFields.shape,
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null),
  { message: 'Latitude and longitude must be supplied together' });

export const reviseBusinessLocationSchema = z.object({
  expectedVersion: z.number().int().positive(),
  ...locationFields.shape,
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null),
  { message: 'Latitude and longitude must be supplied together' });

export const confirmBusinessLocationSchema = z.object({
  expectedVersion: z.number().int().positive(),
  pinConfirmed: z.literal(true),
}).strict();
