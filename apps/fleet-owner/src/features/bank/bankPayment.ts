import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
export interface BankInstruction {
  id: string;
  purpose: string;
  status: string;
  amountMinor: string;
  currency: string;
  payerBusinessId: string;
  payeeBusinessId: string;
  orderVersion: number;
  freightEstimateId: string | null;
  paymentReference: string;
  claimedUtr: string | null;
  confirmedAmountMinor: string | null;
  beneficiary: {
    version: number;
    accountHolder: string;
    accountLast4: string;
    ifsc: string;
  };
}
export const instructionIdentity = (i: BankInstruction) =>
  JSON.stringify([
    i.id,
    i.status,
    i.amountMinor,
    i.orderVersion,
    i.freightEstimateId,
    i.beneficiary.version,
  ]);
export function bankStatus(status: string) {
  return (
    (
      {
        INSTRUCTED: 'Awaiting transfer report',
        PAYER_CLAIMED: 'Payer reported transfer — bank credit not confirmed',
        PAYEE_CONFIRMED: 'Payee confirmed bank credit',
        DISPUTED: 'Disputed — credit indication frozen',
        REVERSED: 'Payee reported reversed credit',
        VOIDED: 'Voided — do not use this instruction',
      } as Record<string, string>
    )[status] || status
  );
}
export async function bankOwner(userId: string, businessId: string) {
  const me = await httpClient.get<{
    userId: string;
    businesses: { id: string; role: string }[];
  }>('/api/v1/me');
  if (me.userId !== userId)
    throw new Error('Account changed. Reopen bank payments.');
  return me.businesses.some((b) => b.id === businessId && b.role === 'OWNER');
}
// Keep each exact action's key for retries after a lost response. Never persist bank
// account/form data to browser storage or automatically retry a financial attestation.
export function bankWriter() {
  const attempts = new Map<string, string>();
  return async <T>(method: 'post' | 'put', path: string, body: unknown) => {
    const fingerprint = JSON.stringify([method, path, body]);
    let key = attempts.get(fingerprint);
    if (!key) {
      key = generateIdempotencyKey('bank');
      attempts.set(fingerprint, key);
    }
    return httpClient[method]<T>(path, body, { idempotencyKey: key });
  };
}
export async function currentInstruction(
  consignmentId: string,
  businessId: string,
  expected: BankInstruction,
) {
  const rows = await httpClient.get<BankInstruction[]>(
    `/api/v1/consignments/${encodeURIComponent(consignmentId)}/bank-instructions`,
  );
  const current = rows.filter(
    (i) => i.purpose === 'FREIGHT' && i.payeeBusinessId === businessId,
  )[0];
  if (
    !current ||
    instructionIdentity(current) !== instructionIdentity(expected)
  )
    throw new Error(
      'Payment instruction changed. Refresh and verify the current quote, beneficiary and status before continuing.',
    );
  return current;
}

export function toMinor(rupees: string) {
  if (!/^(0|[1-9][0-9]{0,12})(\.[0-9]{1,2})?$/.test(rupees))
    throw new Error('Enter rupees with at most two decimal places.');
  const [whole, fraction = ''] = rupees.split('.');
  return (BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, '0'))).toString();
}
export function formatMinor(minor: string) {
  const paise = BigInt(minor);
  const sign = paise < 0n ? '-' : '';
  const absolute = paise < 0n ? -paise : paise;
  return `${sign}${(absolute / 100n).toLocaleString('en-IN')}.${(absolute % 100n).toString().padStart(2, '0')}`;
}
