import { z } from 'zod';

export const createTransportRequestSchema = z.object({
  consignmentId: z.uuid(),
  fleetBusinessId: z.uuid(),
});

export const acceptTransportRequestSchema = z.object({
  fleetBusinessId: z.uuid().optional(),
});

export const rejectTransportRequestSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const transportFitWindowQuerySchema = z
  .object({
    plannedStartAt: z.iso.datetime({ offset: true }).optional(),
    plannedEndAt: z.iso.datetime({ offset: true }).optional(),
  })
  .refine(
    (value) => Boolean(value.plannedStartAt) === Boolean(value.plannedEndAt),
    {
      message: 'Both plannedStartAt and plannedEndAt are required for a window',
    },
  )
  .refine(
    (value) =>
      !value.plannedStartAt ||
      (Date.parse(value.plannedEndAt!) > Date.parse(value.plannedStartAt) &&
        Date.parse(value.plannedEndAt!) - Date.parse(value.plannedStartAt) <=
          90 * 86_400_000),
    {
      message: 'Window must be positive and no longer than 90 days',
    },
  );
