import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';

const decimal = z.union([
  z.string().regex(/^-?\d+(\.\d+)?$/),
  z.number().finite(),
]);
const approval = z.string().nullable();
const policy = z.object({
  id: z.string(),
  consignment_id: z.string(),
  version: z.number().int().positive(),
  commodity_id: z.string(),
  ordered_to_loaded_bp: z.number().int().min(0).max(10000),
  loaded_to_unloaded_bp: z.number().int().min(0).max(10000),
  status: z.enum(['PENDING', 'ACTIVE', 'SUPERSEDED']),
  buyer_approved_by: approval,
  seller_approved_by: approval,
  proposed_at: z.string(),
  accepted_at: z.string().nullable(),
});
const assessment = z.object({
  baseline_kind: z.enum(['ORDERED', 'LOADED']),
  baseline_weight_kg: decimal,
  measured_weight_kg: decimal,
  delta_weight_kg: decimal,
  delta_percent: decimal.nullable(),
  classification: z.enum([
    'EXACT',
    'WITHIN',
    'ABOVE',
    'UNCONFIGURED',
    'NO_BASELINE',
  ]),
  measurement_source: z.enum([
    'DRIVER_REPORTED',
    'OPERATOR_CONFIRMED',
    'CERTIFIED_SCALE',
  ]),
  policy_id: z.string().nullable(),
  policy_version: z.number().int().nullable(),
  gross_weight_kg: decimal.nullable(),
  tare_weight_kg: decimal.nullable(),
  scale_precision_g: z.number().nullable(),
});
const measurement = z.object({
  split_drop_id: z.string().nullable().optional(),
  split_drop: z
    .object({
      sequence: z.number().int(),
      address: z.record(z.string(), z.unknown()),
    })
    .nullable()
    .optional(),
  id: z.string(),
  consignment_id: z.string(),
  kind: z.enum(['LOAD', 'UNLOAD']),
  planned_weight_kg: decimal,
  actual_weight_kg: decimal,
  planned_package_count: z.number().int(),
  actual_package_count: z.number().int(),
  status: z.enum(['RECORDED', 'REVIEW_REQUIRED', 'RESOLVED']),
  evidence_id: z.string().nullable(),
  variance_note: z.string().nullable().optional(),
  created_at: z.string(),
  correction_revision: z.number().int().optional(),
  weight_assessment: assessment.nullable(),
  items: z.array(
    z.object({
      order_item_id: z.string(),
      planned_quantity: decimal,
      actual_quantity: decimal,
    }),
  ),
});
const agreement = z.object({
  id: z.string(),
  consignment_id: z.string(),
  load_event_id: z.string(),
  version: z.number().int().positive(),
  amount_minor: z.string().regex(/^-?\d+$/),
  reason: z.string(),
  status: z.enum(['PROPOSED', 'CONFIRMED', 'DISPUTED', 'SUPERSEDED']),
  buyer_approved_by: approval,
  seller_approved_by: approval,
  events: z.array(
    z.object({
      kind: z.string(),
      business_id: z.string(),
      note: z.string().nullable(),
      created_at: z.string(),
    }),
  ),
});
export type WeightPolicy = z.infer<typeof policy>;
export type WeightMeasurement = z.infer<typeof measurement>;
export type WeightAgreement = z.infer<typeof agreement>;
export type WeightSnapshot = {
  policies: WeightPolicy[];
  activePolicyId: string | null;
  measurements: WeightMeasurement[];
  agreements: WeightAgreement[];
};
const path = (id: string) => `/api/v1/consignments/${id}`;
const post = async (url: string, body: unknown) =>
  (await vtFetch(url, { method: 'POST', body: JSON.stringify(body) })).data;
export const weightService = {
  async read(id: string): Promise<WeightSnapshot> {
    const [p, m, a] = await Promise.all([
      vtFetch(`${path(id)}/weight-policies`, { cache: 'no-store' }),
      vtFetch(`${path(id)}/load-events`, { cache: 'no-store' }),
      vtFetch(`${path(id)}/weight-adjustments`, { cache: 'no-store' }),
    ]);
    const policyResult = z
      .object({ data: z.array(policy), activePolicyId: z.string().nullable() })
      .safeParse(p);
    const measurementResult = z.array(measurement).safeParse(m.data),
      agreementResult = z.array(agreement).safeParse(a.data);
    if (
      !policyResult.success ||
      !measurementResult.success ||
      !agreementResult.success
    )
      throw Error(
        'Complete weight records are unavailable. Refresh before acting.',
      );
    const policies = policyResult.data,
      measurements = measurementResult.data,
      agreements = agreementResult.data;
    if (
      [...policies.data, ...measurements, ...agreements].some(
        (r) => r.consignment_id !== id,
      ) ||
      (policies.activePolicyId !== null &&
        !policies.data.some(
          (r) => r.id === policies.activePolicyId && r.status === 'ACTIVE',
        ))
    )
      throw Error(
        'Weight records do not match this consignment. Refresh before acting.',
      );
    return {
      policies: policies.data,
      activePolicyId: policies.activePolicyId,
      measurements,
      agreements,
    };
  },
  proposePolicy: (
    id: string,
    body: {
      businessId: string;
      orderedToLoadedBp: number;
      loadedToUnloadedBp: number;
    },
  ) => post(`${path(id)}/weight-policies`, body),
  approvePolicy: (id: string, policyId: string, businessId: string) =>
    post(`${path(id)}/weight-policies/${policyId}/approve`, { businessId }),
  proposeAdjustment: (
    id: string,
    body: {
      businessId: string;
      loadEventId: string;
      amountMinor: string;
      reason: string;
    },
  ) => post(`${path(id)}/weight-adjustments`, body),
  approveAdjustment: (id: string, agreementId: string, businessId: string) =>
    post(`${path(id)}/weight-adjustments/${agreementId}/approve`, {
      businessId,
    }),
  dispute: (
    id: string,
    agreementId: string,
    businessId: string,
    note: string,
  ) =>
    post(`${path(id)}/weight-adjustments/${agreementId}/dispute`, {
      businessId,
      note,
    }),
};

// INR strings stay exact even above JavaScript's safe-integer limit.
export function signedRupees(minor: string) {
  const value = BigInt(minor),
    absolute = value < 0n ? -value : value;
  return `${value < 0n ? '-' : value > 0n ? '+' : ''}₹${(absolute / 100n).toLocaleString('en-IN')}.${(absolute % 100n).toString().padStart(2, '0')}`;
}
export function signedDecimal(value: string | number | null) {
  if (value === null) return 'Unavailable';
  const text = String(value);
  return Number(value) > 0 ? `+${text}` : text;
}
