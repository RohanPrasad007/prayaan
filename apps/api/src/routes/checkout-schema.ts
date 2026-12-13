import { packingLineSchema } from '../packing-plan.js';
import { z } from 'zod';
import { bookingLocation } from '../booking-location-schema.js';
import { savedLocationSelection } from '../operational-location-snapshot.js';
export const checkoutFreightPreviewSchema = z
  .strictObject({
    buyerBusinessId: z.uuid(),
    items: z
      .array(
        z.strictObject({
          lotId: z.uuid(),
          quantity: z.number().positive().max(1000000000).multipleOf(0.0001),
        }),
      )
      .min(1)
      .max(100),
    destination: z.union([savedLocationSelection, bookingLocation]),
  })
  .superRefine((value, ctx) => {
    if (new Set(value.items.map((i) => i.lotId)).size !== value.items.length)
      ctx.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'A listing may appear only once.',
      });
  });

const positiveInteger = z.number().int().positive();
const nonnegativeInteger = z.number().int().nonnegative();
const minor = z.string().regex(/^(?:0|[1-9]\d*)$/);
export const checkoutFreightPreviewResultSchema = z.object({
  buyerBusinessId: z.uuid(),
  priceSource: z.literal('STANDARD_LISTING_PRICES'),
  goodsSubtotalMinor: minor,
  freightTotalMinor: minor,
  totalMinor: minor,
  advanceDueMinor: minor,
  advanceSchedule: z.literal('UPFRONT_20_TOTAL'),
  previewOnly: z.literal(true),
  reservesStock: z.literal(false),
  reservesVehicle: z.literal(false),
  observedAt: z.iso.datetime(),
  expiresInSeconds: z.literal(300),
  tariffDemo: z.literal(true),
  consignments: z
    .array(
      z.object({
        sellerBusinessId: z.uuid(),
        origin: z.record(z.string(), z.unknown()),
        destination: z.record(z.string(), z.unknown()),
        packing: z.object({
          lines: z.array(
            packingLineSchema.extend({
              packageCount: positiveInteger,
              partialPack: z.boolean(),
              grossWeightKgUpperBound: z.string(),
              volumeM3: z.string(),
            }),
          ),
          packageCount: positiveInteger,
          grossWeightKgUpperBound: z.string(),
          volumeM3: z.string(),
          nonStackableFloorM2: z.string(),
          hasPartialPack: z.boolean(),
          measurementSource: z.literal('SELLER_DECLARED_PLANNING'),
          finalPackedMeasurementRequired: z.literal(true),
        }),
        selectedProfiles: z.array(
          z.object({
            lotId: z.uuid(),
            profileId: z.uuid(),
            profileVersion: positiveInteger,
            quantity: z.string(),
          }),
        ),
        road: z.object({
          provider: z.enum(['OPENROUTESERVICE', 'GEOAPIFY']),
          profile: z.enum(['driving-car', 'drive']),
          distanceM: positiveInteger,
          durationSeconds: positiveInteger,
          observedAt: z.iso.datetime(),
          truckSafe: z.literal(false),
          geometry: z
            .object({
              type: z.literal('LineString'),
              coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
            })
            .optional(),
        }),
        price: z.object({
          amountMinor: minor,
          distanceM: positiveInteger,
          travelSeconds: positiveInteger,
          estimatedSeconds: positiveInteger,
          shareBp: positiveInteger,
          tier: z.object({
            id: z.string(),
            weightKg: positiveInteger,
            volumeM3: positiveInteger,
            rateMinorPerKm: positiveInteger,
            minimumMinor: positiveInteger,
          }),
          tariffVersion: z.string(),
          calculationVersion: z.literal(2),
          serviceMinutesPerStop: nonnegativeInteger,
          travelBufferBp: nonnegativeInteger,
          demo: z.literal(true),
          currency: z.literal('INR'),
          tollsIncluded: z.literal(false),
        }),
        measurementSource: z.literal('SELLER_DECLARED_PLANNING'),
        finalPackedMeasurementRequired: z.literal(true),
      }),
    )
    .min(1)
    .max(100),
});

export const freightAcceptInputSchema = z.object({
  estimateIds: z.array(z.uuid()).min(1).max(100),
  expectedOrderVersion: z.number().int().positive().optional(),
  expectedTotalMinor: z
    .string()
    .regex(/^[1-9][0-9]{0,14}$/)
    .optional(),
});
