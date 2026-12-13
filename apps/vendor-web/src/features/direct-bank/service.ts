import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import {
  assertVendorSession,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import { z } from 'zod';
import {
  ApiError,
  generateIdempotencyKey,
  getAuthUser,
  vtFetch,
} from '@/lib/api-client';
const uuid = z.uuid(),
  amount = z.string().regex(/^[1-9][0-9]{0,14}$/);
export const statusSchema = z.enum([
  'INSTRUCTED',
  'ACKNOWLEDGED',
  'PAYER_CLAIMED',
  'PAYEE_CONFIRMED',
  'DISPUTED',
  'REVERSED',
  'VOIDED',
]);
export const instructionSchema = z.object({
  id: uuid,
  consignmentId: uuid,
  purpose: z.enum(['GOODS', 'FREIGHT']),
  paymentReference: z.string(),
  status: statusSchema,
  amountMinor: amount,
  currency: z.literal('INR'),
  payerBusinessId: uuid,
  payeeBusinessId: uuid,
  orderVersion: z.number().int().positive(),
  freightEstimateId: uuid.nullable(),
  beneficiary: z.object({
    version: z.number().int().positive(),
    accountHolder: z.string(),
    accountNumber: z.string().regex(/^\d{6,20}$/),
    accountLast4: z.string().length(4),
    ifsc: z.string(),
  }),
  claimedUtr: z.string().nullable(),
  claimedAmountMinor: amount.nullable(),
  confirmedAmountMinor: amount.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BankInstruction = z.infer<typeof instructionSchema>;
export type BankContext = {
  businessId: string;
  consignmentId: string;
  buyerBusinessId: string;
  sellerBusinessId: string;
  isCurrent?: () => boolean;
};
export const beneficiaryFields = z.object({
  accountHolder: z.string().trim().min(3).max(160),
  accountNumber: z
    .string()
    .regex(/^\d{6,20}$/, 'Enter 6–20 account digits without spaces.'),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC format.'),
});
export type BeneficiaryFields = z.infer<typeof beneficiaryFields>;
const beneficiarySchema = beneficiaryFields.extend({
  businessId: uuid,
  version: z.number().int().positive(),
  updatedAt: z.string(),
});
export type Beneficiary = z.infer<typeof beneficiarySchema>;
export const ackFields = z.object({
  verificationMethod: z.enum(['PHONE_CALL', 'IN_PERSON', 'KNOWN_BANK_CONTACT']),
  note: z.string().trim().min(10).max(500),
});
export const noteFields = z.object({
  note: z
    .string()
    .trim()
    .min(10, 'Explain this action in at least 10 characters.')
    .max(1000),
});
export const transferFields = z
  .object({
    utr: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{8,35}$/, 'Enter the actual 8–35 character UTR.'),
    amountMinor: amount,
    at: z.string().min(1, 'Enter the actual bank timestamp.'),
  })
  .superRefine((v, c) => {
    if (!Number.isFinite(Date.parse(v.at)) || Date.parse(v.at) > Date.now())
      c.addIssue({
        code: 'custom',
        path: ['at'],
        message: 'Bank time must be valid and not in the future.',
      });
  });
export type TransferFields = z.infer<typeof transferFields>;
const eventSchema = z.object({
  id: uuid,
  kind: z.string(),
  business_id: uuid,
  details: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});
export type BankEvent = z.infer<typeof eventSchema>;
const root = (c: BankContext) => {
  [
    c.businessId,
    c.consignmentId,
    c.buyerBusinessId,
    c.sellerBusinessId,
  ].forEach((id) => uuid.parse(id));
  return `/api/v1/consignments/${c.consignmentId}/bank-instructions`;
};
const instructionRoot = (id: string) =>
  `/api/v1/bank-instructions/${uuid.parse(id)}`;
const actor = () => {
  const user = getAuthUser<{ userId?: string; id?: string; email?: string }>();
  if (!user || !(user.userId || user.id || user.email))
    throw Error('Sign in before recording a bank action.');
  return JSON.stringify([user.userId ?? user.id ?? null, user.email ?? null]);
};
function requireCurrent(isCurrent: (() => boolean) | undefined) {
  if (isCurrent && !isCurrent())
    throw Error(
      'Business or account changed. Reopen the bank record before continuing.',
    );
}
const attempts = new Map<string, string>();
/** Persist only an opaque digest/key, never bank details, UTR, notes or signed URLs. */
export async function bankMutation<T>(
  businessId: string,
  path: string,
  body: unknown,
  method = 'POST',
  isCurrent?: () => boolean,
): Promise<T> {
  requireCurrent(isCurrent);
  const before = actor();
  if (!crypto?.subtle)
    throw Error('Use HTTPS or localhost for secure bank-record retry storage.');
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(
      JSON.stringify([before, businessId, method, path, body]),
    ),
  );
  if (actor() !== before)
    throw Error(
      'Account changed. Review the selected business before recording a bank action.',
    );
  requireCurrent(isCurrent);
  const scope = `vt_bank_attempt:${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')}`;
  let key = attempts.get(scope);
  try {
    key = localStorage.getItem(scope) ?? key;
  } catch {
    /* Retain memory retry if storage unavailable. */
  }
  key ??= generateIdempotencyKey('bank');
  attempts.set(scope, key);
  try {
    localStorage.setItem(scope, key);
  } catch {
    /* Memory retry retained. */
  }
  if (actor() !== before)
    throw Error('Account changed before bank action submission.');
  try {
    requireCurrent(isCurrent);
    const result = (
      await vtFetch<T>(path, {
        method,
        body: JSON.stringify(body),
        idempotencyKey: key,
      })
    ).data;
    requireCurrent(isCurrent);
    if (attempts.get(scope) === key) attempts.delete(scope);
    try {
      if (localStorage.getItem(scope) === key) localStorage.removeItem(scope);
    } catch {
      /* No raw financial fields stored. */
    }
    return result;
  } catch (e) {
    if (
      e instanceof ApiError &&
      e.status >= 400 &&
      e.status < 500 &&
      e.status !== 408 &&
      !requiresMutationReconciliation(e)
    ) {
      if (attempts.get(scope) === key) attempts.delete(scope);
      try {
        if (localStorage.getItem(scope) === key) localStorage.removeItem(scope);
      } catch {
        /* Memory already removed. */
      }
    }
    throw e;
  }
}
export const bankLabels: Record<BankInstruction['status'], string> = {
  INSTRUCTED: 'Instructions recorded — transfer not reported',
  ACKNOWLEDGED: 'Beneficiary acknowledged out of band — transfer not reported',
  PAYER_CLAIMED: 'Payer reported transfer — credit NOT confirmed',
  PAYEE_CONFIRMED:
    'Payee confirmed bank credit — not independently bank verified',
  DISPUTED: 'Disputed — paid indication frozen',
  REVERSED: 'Payee reported reversal — not paid',
  VOIDED: 'Voided historical instruction — do not transfer to these details',
};
function checkParty(c: BankContext, i: BankInstruction) {
  if (
    i.consignmentId !== c.consignmentId ||
    i.payerBusinessId !== c.buyerBusinessId ||
    ![i.payerBusinessId, i.payeeBusinessId].includes(c.businessId) ||
    (i.purpose === 'GOODS' && i.payeeBusinessId !== c.sellerBusinessId)
  )
    throw Error(
      'Bank instruction does not match this selected business and shipment.',
    );
}
export type ReceiptIntent = {
  storagePath: string;
  signedUploadUrl: string;
  mimeType: string;
  sizeBytes: number;
};
export function checkReceipt(file: File) {
  if (
    !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) ||
    file.size <= 0 ||
    file.size > 10_485_760
  )
    throw Error('Choose a nonempty PDF, JPEG or PNG receipt up to 10 MiB.');
}
function storageUrl(raw: string, prefix: string) {
  const u = new URL(raw);
  if (
    u.protocol !== 'https:' ||
    u.hostname !== 'aqziacloliklfqxvtzjj.supabase.co' ||
    u.username ||
    u.password ||
    !u.pathname.startsWith(prefix)
  )
    throw Error('Private bank evidence URL could not be validated.');
  return u;
}
const bankPriceSchema = z.object({
  orderId: uuid,
  status: z.string(),
  orderVersion: z.number().int().positive(),
  goodsSubtotalMinor: amount,
  freightTotalMinor: amount,
  totalMinor: amount,
  missingFreightConsignmentIds: z.array(uuid),
  freightByConsignment: z.array(
    z.object({
      consignmentId: uuid,
      state: z.enum(['UNKNOWN', 'ESTIMATED', 'ACCEPTED']),
      estimateId: uuid.optional(),
      amountMinor: amount.optional(),
    }),
  ),
});
export type BankPrice = z.infer<typeof bankPriceSchema>;
export const bankService = {
  async price(orderId: string) {
    uuid.parse(orderId);
    const value = bankPriceSchema.safeParse(
      (
        await vtFetch(`/api/v1/orders/${orderId}/payment-readiness`, {
          cache: 'no-store',
        })
      ).data,
    );
    if (!value.success || value.data.orderId !== orderId)
      throw Error(
        'Current bank-order pricing is incomplete. Refresh the order and calculate freight before requesting instructions.',
      );
    return value.data;
  },
  async acceptPrice(
    businessId: string,
    price: BankPrice,
    isCurrent?: () => boolean,
  ) {
    const estimateIds = price.freightByConsignment.map((p) => p.estimateId);
    if (
      estimateIds.some((id) => !id) ||
      new Set(estimateIds).size !== estimateIds.length
    )
      throw Error('Current freight prices are incomplete. Refresh first.');
    const receipt = await bankMutation<{ id: string; version: number }>(
      businessId,
      `/api/v1/orders/${price.orderId}/accept-freight`,
      {
        estimateIds,
        expectedOrderVersion: price.orderVersion,
        expectedTotalMinor: price.totalMinor,
      },
      'POST',
      isCurrent,
    );
    if (
      receipt.id !== price.orderId ||
      Number(receipt.version) !== price.orderVersion + 1
    )
      throw Error(
        'Freight acceptance receipt is unconfirmed. Refresh before another action.',
      );
  },
  async beneficiary(businessId: string, isCurrent?: () => boolean) {
    requireCurrent(isCurrent);
    uuid.parse(businessId);
    try {
      const value = beneficiarySchema.parse(
        (
          await vtFetch(`/api/v1/businesses/${businessId}/bank-beneficiary`, {
            cache: 'no-store',
          })
        ).data,
      );
      requireCurrent(isCurrent);
      if (value.businessId !== businessId)
        throw Error('Beneficiary belongs to another business.');
      return value;
    } catch (e) {
      if (
        e instanceof ApiError &&
        e.status === 404 &&
        e.code === 'BANK_BENEFICIARY_MISSING'
      )
        return null;
      throw e;
    }
  },
  async saveBeneficiary(
    businessId: string,
    fields: BeneficiaryFields,
    expectedVersion: number,
    isCurrent?: () => boolean,
  ) {
    uuid.parse(businessId);
    const input = beneficiaryFields.parse(fields);
    const r = await bankMutation<{
      businessId: string;
      version: number;
      accountLast4: string;
    }>(
      businessId,
      `/api/v1/businesses/${businessId}/bank-beneficiary`,
      { ...input, expectedVersion },
      'PUT',
      isCurrent,
    );
    if (
      r.businessId !== businessId ||
      !Number.isInteger(r.version) ||
      r.accountLast4 !== input.accountNumber.slice(-4)
    )
      throw Error(
        'Beneficiary save receipt could not be confirmed. Refresh before retrying.',
      );
    const read = await bankService.beneficiary(businessId, isCurrent);
    if (
      !read ||
      read.version !== r.version ||
      read.accountHolder !== input.accountHolder ||
      read.accountNumber !== input.accountNumber ||
      read.ifsc !== input.ifsc
    )
      throw Error(
        'Beneficiary readback differs. Refresh before another change.',
      );
  },
  async read(c: BankContext) {
    requireCurrent(c.isCurrent);
    const values = z.array(instructionSchema).parse(
      (
        await vtFetch(root(c), {
          params: { businessId: c.businessId },
          cache: 'no-store',
        })
      ).data,
    );
    requireCurrent(c.isCurrent);
    values.forEach((i) => checkParty(c, i));
    return values;
  },
  async issue(c: BankContext, purpose: 'GOODS' | 'FREIGHT') {
    const r = await bankMutation<{
      id: string;
      status: string;
      payerBusinessId: string;
      payeeBusinessId: string;
      purpose: string;
      amountMinor: string;
    }>(c.businessId, root(c), { purpose }, 'POST', c.isCurrent);
    uuid.parse(r.id);
    if (
      r.payerBusinessId !== c.buyerBusinessId ||
      r.purpose !== purpose ||
      (purpose === 'GOODS' && r.payeeBusinessId !== c.sellerBusinessId) ||
      !statusSchema.safeParse(r.status).success ||
      !amount.safeParse(r.amountMinor).success
    )
      throw Error(
        'Instruction receipt could not be confirmed. Refresh before retrying.',
      );
  },
  async events(c: BankContext, i: BankInstruction) {
    requireCurrent(c.isCurrent);
    checkParty(c, i);
    return z.array(eventSchema).parse(
      (
        await vtFetch(`${instructionRoot(i.id)}/events`, {
          cache: 'no-store',
        })
      ).data,
    );
  },
  async action(
    c: BankContext,
    i: BankInstruction,
    action:
      | 'acknowledge-beneficiary'
      | 'claim'
      | 'confirm-credit'
      | 'dispute'
      | 'withdraw-dispute'
      | 'record-reversal',
    body: unknown,
  ) {
    requireCurrent(c.isCurrent);
    checkParty(c, i);
    const r = await bankMutation<{ id: string; status: string }>(
      c.businessId,
      `${instructionRoot(i.id)}/${action}`,
      body,
      'POST',
      c.isCurrent,
    );
    const expected = {
      'acknowledge-beneficiary': ['ACKNOWLEDGED'],
      claim: ['PAYER_CLAIMED'],
      'confirm-credit': ['PAYEE_CONFIRMED'],
      dispute: ['DISPUTED'],
      'withdraw-dispute': [
        'INSTRUCTED',
        'ACKNOWLEDGED',
        'PAYER_CLAIMED',
        'PAYEE_CONFIRMED',
      ],
      'record-reversal': ['REVERSED'],
    }[action];
    if (r.id !== i.id || !expected.includes(r.status))
      throw Error(
        'Bank action receipt could not be confirmed. Refresh before retrying.',
      );
  },
  async receiptIntent(c: BankContext, i: BankInstruction, file: File) {
    requireCurrent(c.isCurrent);
    checkParty(c, i);
    checkReceipt(file);
    const r = z
      .object({
        storagePath: z.string(),
        signedUploadUrl: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number(),
      })
      .parse(
        await bankMutation(
          c.businessId,
          `${instructionRoot(i.id)}/receipt-upload-intents`,
          { mimeType: file.type, sizeBytes: file.size },
          'POST',
          c.isCurrent,
        ),
      );
    const url = storageUrl(
      r.signedUploadUrl,
      '/storage/v1/object/upload/sign/',
    );
    if (
      !r.storagePath.startsWith(`payments/${i.id}/`) ||
      !url.pathname.endsWith(`/${r.storagePath}`) ||
      !url.searchParams.get('token') ||
      r.mimeType !== file.type ||
      r.sizeBytes !== file.size
    )
      throw Error('Receipt upload intent does not match this instruction.');
    return r;
  },
  async upload(
    c: BankContext,
    i: BankInstruction,
    intent: ReceiptIntent,
    file: File,
  ) {
    const generation = vendorSessionGeneration();
    requireCurrent(c.isCurrent);
    checkParty(c, i);
    checkReceipt(file);
    const u = storageUrl(
      intent.signedUploadUrl,
      '/storage/v1/object/upload/sign/',
    );
    if (
      !intent.storagePath.startsWith(`payments/${i.id}/`) ||
      !u.pathname.endsWith(`/${intent.storagePath}`) ||
      file.type !== intent.mimeType ||
      file.size !== intent.sizeBytes
    )
      throw Error('Receipt upload context changed.');
    const body = new FormData();
    body.append('cacheControl', '0');
    body.append('', file);
    assertVendorSession(generation);
    const r = await fetch(u.href, {
      method: 'PUT',
      body,
      credentials: 'omit',
      redirect: 'error',
      headers: { 'x-upsert': 'false' },
    });
    assertVendorSession(generation);
    if (!r.ok)
      throw Error(
        `Receipt upload unconfirmed (${r.status}). Keep this intent and retry; a receipt is not bank credit.`,
      );
  },
  async receipt(c: BankContext, i: BankInstruction) {
    const generation = vendorSessionGeneration();
    requireCurrent(c.isCurrent);
    checkParty(c, i);
    const r = (
      await vtFetch<{ signedReadUrl: string }>(
        `${instructionRoot(i.id)}/receipt`,
        { cache: 'no-store' },
      )
    ).data;
    requireCurrent(c.isCurrent);
    const u = storageUrl(r.signedReadUrl, '/storage/v1/object/sign/');
    if (!u.pathname.includes(`/payments/${i.id}/`))
      throw Error('Receipt belongs to another instruction.');
    assertVendorSession(generation);
    const response = await fetch(u.href, {
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    });
    assertVendorSession(generation);
    if (!response.ok)
      throw Error('Private receipt is unavailable. Refresh and retry.');
    const mime = response.headers.get('content-type')?.split(';')[0];
    if (!mime || !['application/pdf', 'image/jpeg', 'image/png'].includes(mime))
      throw Error('Receipt file type is unsupported.');
    const blob = await response.blob();
    assertVendorSession(generation);
    if (!blob.size || blob.size > 10_485_760)
      throw Error('Receipt size is invalid.');
    return blob;
  },
  async release(
    businessId: string,
    orderId: string,
    isCurrent?: () => boolean,
  ) {
    uuid.parse(orderId);
    const r = await bankMutation<{ orderId: string; status: string }>(
      businessId,
      `/api/v1/orders/${orderId}/bank-release`,
      {},
      'POST',
      isCurrent,
    );
    if (r.orderId !== orderId || r.status !== 'CONFIRMED')
      throw Error(
        'Bank release receipt could not be confirmed. Refresh the order.',
      );
  },
};
