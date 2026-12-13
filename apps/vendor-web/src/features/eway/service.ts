import {
  assertVendorSession,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';

const uuid = z.uuid();
const billSchema = z.object({
  id: uuid,
  decision_version: z.number().int().positive(),
  bill_number: z.string().regex(/^\d{12}$/),
  invoice_reference: z.string(),
  issued_at: z.string(),
  valid_until: z.string(),
  vehicle_number: z.string(),
  status: z.enum([
    'UPLOAD_PENDING',
    'PARTY_SUPPLIED',
    'MANUALLY_REVIEWED',
    'REJECTED',
    'CANCELLED',
  ]),
  submitted_by: z.string(),
  reviewed_by: z.string().nullable(),
  review_note: z.string().nullable(),
  reviewed_at: z.string().nullable(),
  created_at: z.string(),
});
export const recordSchema = z.object({
  consignmentId: uuid,
  sellerBusinessId: uuid,
  buyerBusinessId: uuid,
  consignmentStatus: z.string(),
  pickupStarted: z.boolean(),
  gateEnabled: z.boolean(),
  assignedVehicles: z.array(z.string()),
  generators: z.array(
    z.object({
      businessId: uuid,
      role: z.enum(['SELLER', 'BUYER', 'TRANSPORTER']),
      name: z.string().nullable(),
    }),
  ),
  decision: z.object({
    applicability: z.enum(['UNDECIDED', 'NOT_REQUIRED', 'REQUIRED']),
    version: z.number().int().positive().optional(),
    reason: z.string().optional(),
    generator_business_id: uuid.nullable().optional(),
    generator_role: z
      .enum(['SELLER', 'BUYER', 'TRANSPORTER'])
      .nullable()
      .optional(),
    generator_identifier: z.string().nullable().optional(),
  }),
  bills: z.array(billSchema),
  events: z.array(
    z.object({
      id: uuid,
      bill_id: uuid.nullable(),
      kind: z.string(),
      created_at: z.string(),
      details: z.record(z.string(), z.unknown()),
    }),
  ),
  notice: z.string(),
});
export type EwayRecord = z.infer<typeof recordSchema>;
export type EwayBill = z.infer<typeof billSchema>;
export type EwayContext = {
  consignmentId: string;
  sellerBusinessId: string;
  buyerBusinessId: string;
};
export type DecisionInput = {
  applicability: 'NOT_REQUIRED' | 'REQUIRED';
  reason: string;
  expectedVersion: number;
  generatorBusinessId?: string;
  generatorRole?: 'SELLER' | 'BUYER' | 'TRANSPORTER';
  generatorIdentifier?: string;
};
export const billFields = z
  .object({
    billNumber: z
      .string()
      .regex(/^\d{12}$/, 'Enter the 12-digit portal bill number.'),
    invoiceReference: z.string().trim().min(2).max(120),
    issuedAt: z.string().min(1, 'Enter portal issuance time.'),
    validUntil: z.string().min(1, 'Enter portal validity time.'),
    vehicleNumber: z.string().trim().min(5).max(20),
  })
  .superRefine((v, c) => {
    const issued = Date.parse(v.issuedAt),
      valid = Date.parse(v.validUntil);
    if (!Number.isFinite(issued) || issued > Date.now())
      c.addIssue({
        code: 'custom',
        path: ['issuedAt'],
        message: 'Issuance must be a real time at or before now.',
      });
    if (!Number.isFinite(valid) || valid <= Date.now() || valid <= issued)
      c.addIssue({
        code: 'custom',
        path: ['validUntil'],
        message: 'Validity must be current and after issuance.',
      });
  });
export type BillFields = z.infer<typeof billFields>;
export type UploadIntent = {
  billId: string;
  signedUploadUrl: string;
  status: 'UPLOAD_PENDING';
};
const root = (c: EwayContext) => {
  if (
    ![c.consignmentId, c.sellerBusinessId, c.buyerBusinessId].every(
      (v) => uuid.safeParse(v).success,
    )
  )
    throw Error('The shipment context is invalid.');
  return `/api/v1/consignments/${c.consignmentId}/eway`;
};
function evidenceUrl(raw: string, prefix: string) {
  const u = new URL(raw);
  if (
    u.protocol !== 'https:' ||
    u.hostname !== 'aqziacloliklfqxvtzjj.supabase.co' ||
    u.username ||
    u.password ||
    !u.pathname.startsWith(prefix)
  )
    throw Error('Private evidence URL could not be validated.');
  return u.href;
}
export function checkFile(file: File) {
  if (
    !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) ||
    file.size <= 0 ||
    file.size > 10_485_760
  )
    throw Error('Choose a nonempty PDF, JPEG or PNG up to 10 MiB.');
}
export function billCondition(record: EwayRecord, bill: EwayBill) {
  if (bill.decision_version !== record.decision.version)
    return 'Previous decision — historical evidence';
  if (['CANCELLED', 'REJECTED', 'UPLOAD_PENDING'].includes(bill.status))
    return bill.status.replaceAll('_', ' ');
  if (
    !Number.isFinite(Date.parse(bill.valid_until)) ||
    Date.parse(bill.valid_until) <= Date.now()
  )
    return 'EXPIRED — replacement required';
  if (
    !Number.isFinite(Date.parse(bill.issued_at)) ||
    Date.parse(bill.issued_at) > Date.now()
  )
    return 'Invalid issuance time';
  if (bill.status === 'PARTY_SUPPLIED')
    return 'Party supplied — independent platform manual review pending';
  const plate = (s: string) => s.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (!record.assignedVehicles.length)
    return 'Manually reviewed — assigned vehicle not yet available for comparison';
  if (
    !record.assignedVehicles.every(
      (v) => plate(v) === plate(bill.vehicle_number),
    )
  )
    return 'VEHICLE MISMATCH — update on portal and supply replacement';
  return 'Manually reviewed record — server still rechecks all pickup/departure requirements';
}
export const ewayService = {
  async read(c: EwayContext) {
    const r = recordSchema.parse(
      (await vtFetch(root(c), { cache: 'no-store' })).data,
    );
    if (
      r.consignmentId !== c.consignmentId ||
      r.sellerBusinessId !== c.sellerBusinessId ||
      r.buyerBusinessId !== c.buyerBusinessId ||
      (r.decision.applicability !== 'UNDECIDED' && !r.decision.version)
    )
      throw Error(
        'E-way record does not match this shipment. Refresh before acting.',
      );
    return r;
  },
  async decide(c: EwayContext, input: DecisionInput) {
    const r = (
      await vtFetch<{
        applicability: string;
        version: number;
        consignment_id: string;
      }>(`${root(c)}/decision`, { method: 'PUT', body: JSON.stringify(input) })
    ).data;
    if (
      r.consignment_id !== c.consignmentId ||
      r.applicability !== input.applicability ||
      !Number.isInteger(r.version)
    )
      throw Error(
        'Decision receipt could not be confirmed. Refresh before retrying.',
      );
  },
  async intent(
    c: EwayContext,
    fields: BillFields,
    file: File,
    version: number,
  ): Promise<UploadIntent> {
    checkFile(file);
    const v = billFields.parse(fields);
    const r = z
      .object({
        billId: uuid,
        signedUploadUrl: z.string(),
        status: z.literal('UPLOAD_PENDING'),
      })
      .parse(
        (
          await vtFetch(`${root(c)}/upload-intents`, {
            method: 'POST',
            body: JSON.stringify({
              ...v,
              issuedAt: new Date(v.issuedAt).toISOString(),
              validUntil: new Date(v.validUntil).toISOString(),
              mimeType: file.type,
              sizeBytes: file.size,
              expectedDecisionVersion: version,
            }),
          })
        ).data,
      );
    const prefix = '/storage/v1/object/upload/sign/';
    const u = new URL(evidenceUrl(r.signedUploadUrl, prefix));
    if (
      !u.pathname.includes(`/documents/eway/${c.consignmentId}/`) ||
      !u.searchParams.get('token')
    )
      throw Error(
        'Upload intent does not match this shipment. Refresh before retrying.',
      );
    return r;
  },
  async upload(c: EwayContext, intent: UploadIntent, file: File) {
    const generation = vendorSessionGeneration();
    checkFile(file);
    const url = evidenceUrl(
      intent.signedUploadUrl,
      '/storage/v1/object/upload/sign/',
    );
    if (!new URL(url).pathname.includes(`/documents/eway/${c.consignmentId}/`))
      throw Error('Upload context changed.');
    const body = new FormData();
    body.append('cacheControl', '0');
    body.append('', file);
    assertVendorSession(generation);
    const response = await fetch(url, {
      method: 'PUT',
      body,
      credentials: 'omit',
      redirect: 'error',
      headers: { 'x-upsert': 'false' },
    });
    assertVendorSession(generation);
    if (!response.ok)
      throw Error(
        `File upload was not confirmed (${response.status}). Retry this upload or check completion; do not create a replacement blindly.`,
      );
  },
  async complete(c: EwayContext, billId: string) {
    uuid.parse(billId);
    const r = (
      await vtFetch<{
        billId: string;
        status: string;
        officiallyVerified: boolean;
      }>(`${root(c)}/${billId}/complete`, { method: 'POST', body: '{}' })
    ).data;
    if (
      r.billId !== billId ||
      r.status !== 'PARTY_SUPPLIED' ||
      r.officiallyVerified !== false
    )
      throw Error(
        'Completion receipt could not be confirmed. Refresh the record.',
      );
  },
  async cancel(c: EwayContext, billId: string, reason: string) {
    uuid.parse(billId);
    z.string().trim().min(10).max(1000).parse(reason);
    const r = (
      await vtFetch<{ billId: string; status: string }>(
        `${root(c)}/${billId}/cancel`,
        { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) },
      )
    ).data;
    if (r.billId !== billId || r.status !== 'CANCELLED')
      throw Error(
        'Cancellation receipt could not be confirmed. Refresh the record.',
      );
  },
  async file(c: EwayContext, billId: string) {
    const generation = vendorSessionGeneration();
    uuid.parse(billId);
    const r = (
      await vtFetch<{ signedReadUrl: string }>(
        `${root(c)}/${billId}/download`,
        { cache: 'no-store' },
      )
    ).data;
    const url = evidenceUrl(r.signedReadUrl, '/storage/v1/object/sign/');
    if (!new URL(url).pathname.includes(`/documents/eway/${c.consignmentId}/`))
      throw Error('Evidence does not match this shipment.');
    assertVendorSession(generation);
    const response = await fetch(url, {
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    });
    assertVendorSession(generation);
    if (!response.ok)
      throw Error('Private evidence could not be opened. Refresh and retry.');
    const mime = response.headers.get('content-type')?.split(';')[0];
    if (!mime || !['application/pdf', 'image/jpeg', 'image/png'].includes(mime))
      throw Error('Evidence is not a supported document.');
    const blob = await response.blob();
    assertVendorSession(generation);
    if (!blob.size || blob.size > 10_485_760)
      throw Error('Evidence size is invalid.');
    return blob;
  },
};
