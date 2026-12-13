import { z } from 'zod';
const reason = z.string().trim().min(5).max(500);
export const platformTriageInputSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('ASSIGN'),
    assignedTo: z.string().min(1).max(128).nullable(),
    reason,
  }),
  z.object({
    action: z.literal('NOTE'),
    body: z.string().trim().min(2).max(2000),
    reason,
  }),
  z.object({
    action: z.literal('STATE'),
    state: z.enum(['OPEN', 'ACKNOWLEDGED', 'ESCALATED', 'CLOSED_INTERNAL']),
    reason,
  }),
]);
const id = z.uuid(),
  text = z.string(),
  nullable = text.nullable(),
  date = z.iso.datetime();
const pagination = <T extends z.ZodType>(row: T) =>
  z.object({
    data: z.array(row),
    nextOffset: z.number().int().nonnegative().nullable(),
  });
export const ewayQueueResultSchema = pagination(
  z.object({
    id,
    consignment_id: id,
    consignment_ref: text,
    business_name: text,
    bill_number: text,
    status: text,
    valid_until: date,
    created_at: date,
    current_decision: z.boolean().nullable(),
  }),
);
export const ratingQueueResultSchema = pagination(
  z.object({
    id,
    consignment_id: id,
    overall: z.number().int(),
    comment: nullable,
    status: text,
    version: z.number().int(),
    created_at: date,
    reviewer_name: text,
    subject_name: text,
    consignment_ref: text,
  }),
);
export const recordQueueResultSchema = pagination(
  z.object({ id, public_ref: text, status: text, label: text }),
);
export const operationsQueueResultSchema = pagination(
  z.object({
    id,
    status: text,
    attempts: z.number().int(),
    created_at: date,
    related_resource_type: nullable.optional(),
    related_resource_id: id.nullable().optional(),
    last_error_code: nullable.optional(),
    kind: text.optional(),
    aggregate_id: id.optional(),
    available_at: date.optional(),
    processed_at: date.nullable().optional(),
    dead_lettered_at: date.nullable().optional(),
  }),
).extend({ checkedAt: date });
const scalarRecord = z.record(
  z.string(),
  z.union([text, z.number(), z.boolean(), z.null()]),
);
export const recordWorkspaceResultSchema = z.object({
  data: z.object({
    record: scalarRecord,
    businesses: z.array(scalarRecord),
    orders: z.array(scalarRecord),
    consignments: z.array(scalarRecord),
    trips: z.array(scalarRecord),
    bank: z.array(scalarRecord),
    cases: z.array(scalarRecord),
    bounded: z.literal(true),
    settlementVerified: z.literal(false),
  }),
});
export const ewayDetailResultSchema = z.object({
  data: z.object({
    id,
    consignment_id: id,
    consignment_ref: text,
    business_name: text,
    bill_number: text,
    invoice_reference: text,
    vehicle_number: text,
    status: text,
    decision_version: z.number().int(),
    current_decision_version: z.number().int().nullable(),
    applicability: nullable,
    valid_until: date,
    submitted_by: text,
    signedReadUrl: nullable,
    expiresInSeconds: z.number().int().nullable(),
    evidence_mime: text,
    evidence_size: text,
    officiallyVerified: z.literal(false),
    events: z.array(
      z.object({
        kind: text,
        created_at: date,
        details: z.record(z.string(), z.unknown()),
      }),
    ),
  }),
});
export const ratingDetailResultSchema = z.object({
  data: z.object({
    id,
    consignment_id: id,
    consignment_ref: text,
    overall: z.number().int(),
    communication: z.number().int(),
    timeliness: z.number().int(),
    comment: nullable,
    status: text,
    version: z.number().int(),
    subject_name: text,
    reviewer_name: text,
    created_at: date,
    revisions: z.array(
      z.object({
        version: z.number().int(),
        status: text,
        change_reason: nullable,
        created_at: date,
      }),
    ),
  }),
});
