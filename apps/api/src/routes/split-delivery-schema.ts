import { z } from 'zod';
import { splitItemSchema } from '../split-delivery.js';
const uuid = z.uuid();
export const splitMeasurementSchema = z.strictObject({
  expectedTripVersion: z.number().int().positive(),
  weightKg: z.string().regex(/^\d{1,10}(?:\.\d{1,3})?$/),
  packageCount: z.number().int().min(0).max(1_000_000),
  items: z.array(splitItemSchema).min(1).max(100),
  evidenceId: uuid,
  varianceNote: z.string().trim().min(5).max(1000).optional(),
  correction: z
    .strictObject({
      expectedRevision: z.number().int().nonnegative(),
      reason: z.string().trim().min(5).max(1000),
    })
    .optional(),
});

export const splitReceiptVerificationSchema = z.strictObject({
  expectedTripVersion: z.number().int().positive(),
  otp: z.string().regex(/^\d{6}$/),
  evidenceId: uuid,
});
export const splitReconciliationSchema = z.strictObject({
  expectedFingerprint: z.string().regex(/^[a-f0-9]{32}$/),
  reason: z.string().trim().min(5).max(1000),
  accountForShortage: z.literal(true),
});
const address = z.record(z.string(), z.unknown());
const item = z.object({
  orderItemId: uuid,
  quantity: z.string(),
  title: z.string().optional(),
  unitCode: z.string().optional(),
});
const drop = z.object({
  id: uuid,
  sequence: z.number().int().nonnegative(),
  address,
  plannedWeightKg: z.string(),
  plannedVolumeM3: z.string(),
  plannedPackageCount: z.number().int(),
  items: z.array(splitItemSchema),
});
export const splitPlanViewSchema = z.object({
  id: uuid,
  consignmentId: uuid,
  version: z.number().int().positive(),
  approvedAt: z.string(),
  drops: z.array(drop).min(2).max(4),
});
export const splitPlanReadSchema = z.object({
  data: z.object({
    consignmentId: uuid,
    orderId: uuid,
    buyerBusinessId: uuid,
    orderVersion: z.number().int(),
    consignmentVersion: z.number().int(),
    orderStatus: z.string(),
    weightKg: z.string().nullable(),
    volumeM3: z.string().nullable(),
    packageCount: z.number().int().nullable(),
    items: z.array(item),
    plan: splitPlanViewSchema.nullable(),
    latestPlanVersion: z.number().int().nonnegative(),
    editable: z.boolean(),
  }),
});
const measurementView = z.object({
  id: uuid,
  kind: z.enum(['LOAD', 'UNLOAD']),
  splitDropId: uuid.nullable(),
  status: z.enum(['RECORDED', 'REVIEW_REQUIRED', 'RESOLVED']),
  evidenceId: uuid,
  revision: z.number().int(),
  weightKg: z.string(),
  packageCount: z.number().int(),
  items: z.array(item),
});
const remaining = z.object({
  weightKg: z.string(),
  packageCount: z.number().int(),
  items: z.array(splitItemSchema),
  empty: z.boolean(),
});
export const splitExecutionReadSchema = z.object({
  data: splitPlanViewSchema
    .extend({
      tripId: uuid,
      parentStatus: z.string(),
      unloaded: remaining.nullable(),
      loaded: measurementView.nullable(),
      remaining: remaining.nullable(),
      balanced: z.boolean(),
      fingerprint: z.string(),
      reconciliation: z
        .object({
          id: uuid,
          weightKg: z.string(),
          packageCount: z.number().int(),
          items: z.record(z.string(), z.string()),
          reason: z.string(),
          accountedAt: z.string(),
        })
        .nullable(),
      drops: z.array(
        drop.extend({
          measurement: measurementView.nullable(),
          prepared: z
            .object({
              stopId: uuid,
              consignmentId: uuid,
              splitDropId: uuid,
              kind: z.literal('DROP'),
              evidenceId: uuid,
            })
            .nullable(),
          receipt: z
            .object({
              splitDropId: uuid,
              verifiedAt: z.string(),
              evidenceId: uuid,
            })
            .nullable(),
        }),
      ),
    })
    .nullable(),
});
export const splitMeasurementResultSchema = z.object({
  data: z.looseObject({
    id: uuid,
    trip_id: uuid,
    consignment_id: uuid,
    driver_id: uuid,
    kind: z.literal('UNLOAD'),
    split_drop_id: uuid,
    status: z.enum(['RECORDED', 'REVIEW_REQUIRED']),
    actual_weight_kg: z.string(),
    actual_package_count: z.number().int(),
    correction_revision: z.number().int(),
    evidence_id: uuid,
  }),
});
export const splitReceiptCodeResultSchema = z.object({
  data: z.object({
    challengeId: uuid,
    code: z.string().regex(/^\d{6}$/),
    expiresInSeconds: z.literal(300),
    notice: z.string(),
  }),
});
export const splitReceiptResultSchema = z.object({
  data: z.object({
    tripId: uuid,
    splitDropId: uuid,
    receiptId: uuid,
    final: z.boolean(),
    tripStatus: z.enum([
      'IN_PROGRESS',
      'DELIVERY_PENDING_CONFIRMATION',
      'DELIVERED',
    ]),
    tripVersion: z.number().int(),
    buyerConfirmationRequired: z.literal(false),
    consignmentStatus: z.string(),
    deliveryComplete: z.literal(true),
    replayed: z.boolean(),
    legacyReconciliationRequired: z.boolean(),
  }),
});
export const splitReconciliationResultSchema = z.object({
  data: z.object({ id: uuid, accountedShortage: remaining }),
});
export const splitProofsResultSchema = z.object({
  data: z.array(
    z.object({
      kind: z.enum(['UNLOADING', 'DELIVERY']),
      url: z.url(),
      expiresInSeconds: z.literal(60),
    }),
  ),
});
