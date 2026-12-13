import { z } from 'zod';
import { savedLocationSelection } from '../operational-location-snapshot.js';

export const proposeDestinationChangeSchema = z.strictObject({
  expectedConsignmentVersion: z.number().int().positive(),
  destination: savedLocationSelection,
  reason: z.string().trim().min(20).max(1000),
});
export const proposeOriginChangeSchema = proposeDestinationChangeSchema
  .omit({ destination: true })
  .extend({ origin: savedLocationSelection });

export const decideDestinationChangeSchema = z.strictObject({
  businessId: z.uuid(),
  expectedVersion: z.number().int().positive(),
  decision: z.enum(['APPROVE', 'REJECT', 'CANCEL']),
  note: z.string().trim().min(20).max(1000),
  acknowledgeInvalidation: z.literal(true),
});

export const remediateRouteSchema = z.strictObject({
  businessId: z.uuid(),
  expectedTripVersion: z.number().int().positive(),
  reason: z.string().trim().min(20).max(1000),
  acknowledgeInvalidation: z.literal(true),
});

export const destinationChangeRecordSchema = z.object({
  id: z.uuid(),
  consignment_id: z.uuid(),
  expected_consignment_version: z.number().int(),
  trip_id: z.uuid().nullable(),
  expected_trip_version: z.number().int().nullable(),
  affected_consignment_ids: z.array(z.uuid()),
  participant_business_ids: z.array(z.uuid()),
  buyer_business_id: z.uuid(),
  initiator_business_id: z.uuid(),
  location_side: z.enum(['ORIGIN', 'DESTINATION']),
  location_id: z.uuid(),
  location_version: z.number().int(),
  previous_location: z.record(z.string(), z.unknown()),
  proposed_location: z.record(z.string(), z.unknown()),
  reason: z.string(),
  status: z.enum(['PENDING', 'APPLIED', 'REJECTED', 'CANCELLED']),
  version: z.number().int(),
  created_by: z.string(),
  created_at: z.string(),
  resolved_at: z.string().nullable(),
  participants: z
    .array(z.object({ id: z.uuid(), name: z.string() }))
    .optional(),
  decisions: z
    .array(
      z.object({
        request_id: z.uuid(),
        business_id: z.uuid(),
        decision: z.string(),
        note: z.string(),
        actor_user_id: z.string(),
        created_at: z.string(),
      }),
    )
    .optional(),
});

export const correctedTripWindowSchema = z.strictObject({
  businessId: z.uuid(),
  expectedTripVersion: z.number().int().positive(),
  plannedStartAt: z.iso.datetime({ offset: true }),
  plannedEndAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(20).max(1000),
  acknowledgeInvalidation: z.literal(true),
});
