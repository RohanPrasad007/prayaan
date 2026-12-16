import { z } from 'zod';
const id = z.string().min(1),
  version = z.number().int().positive(),
  amount = z.string().regex(/^\d+$/),
  nonnegative = z.number().nonnegative().finite();
const schema = z.object({
  remainingLegs: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  legs: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  preservedStopCount: z.number().int().nonnegative().optional(),
  pendingStopIds: z.array(id).nullable().optional(),
  operation: z.enum(['ADD', 'REMOVE', 'REPLAN']).default('ADD'),
  previewId: id,
  tripId: id,
  requestId: id,
  freightEstimateId: id,
  freightAmountMinor: amount,
  tripFreightAmountMinor: amount,
  tripVersion: version,
  cargoVersion: version,
  extraDistanceM: nonnegative,
  extraDurationSeconds: nonnegative,
  deliveryEstimates: z
    .array(
      z.object({
        consignmentId: id,
        estimatedDeliveryAt: z.iso.datetime({ offset: true }),
        destinationCity: z.string().optional(),
        isExistingLoad: z.boolean().optional(),
      }),
    )
    .optional(),
  calculationPolicy: z
    .object({ serviceMinutesPerStop: nonnegative, travelBufferBp: nonnegative })
    .optional(),
  capacity: z.object({
    remainingWeightKg: nonnegative,
    remainingVolumeM3: nonnegative,
  }),
  stops: z
    .array(
      z.object({
        id: id.optional(),
        kind: z.string().min(1),
        address: z.object({
          city: z.string().optional(),
          address: z.string().optional(),
        }),
      }),
    )
    .min(1),
  notice: z.string(),
});
export function validatePoolingPreview(
  value: unknown,
  tripId: string,
  requestId: string,
  operation: 'ADD' | 'REMOVE' | 'REPLAN' = 'ADD',
  pendingStopIds?: readonly string[],
): void {
  const result = schema.safeParse(value);
  if (
    !result.success ||
    result.data.tripId !== tripId ||
    result.data.requestId !== requestId ||
    result.data.operation !== operation ||
    (pendingStopIds !== undefined &&
      (JSON.stringify(result.data.pendingStopIds) !==
        JSON.stringify(pendingStopIds) ||
        result.data.preservedStopCount === undefined ||
        JSON.stringify(
          result.data.stops
            .slice(result.data.preservedStopCount)
            .map((s) => s.id),
        ) !== JSON.stringify(pendingStopIds)))
  )
    throw new Error(
      'Pooling calculation is incomplete or belongs to another trip/load. Refresh and calculate again; no booking is confirmed.',
    );
}
