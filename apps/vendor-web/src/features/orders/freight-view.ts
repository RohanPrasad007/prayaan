import { z } from 'zod';
import { checkoutMoney } from '@/features/checkout/price-format';
const minor = z.string().regex(/^\d+$/).nullable();
export const freightViewSchema = z
  .object({
    state: z.enum([
      'WITHHELD',
      'UNKNOWN',
      'ESTIMATED',
      'ACCEPTED',
      'NOT_REQUIRED',
    ]),
    amountMinor: minor,
  })
  .refine((v) =>
    ['ACCEPTED', 'ESTIMATED'].includes(v.state)
      ? v.amountMinor !== null
      : v.amountMinor === null,
  );
export type FreightView = z.infer<typeof freightViewSchema>;
export function normalizeFreightView(raw: unknown, scope: string): FreightView {
  if (scope === 'SELLER_GOODS') return { state: 'WITHHELD', amountMinor: null };
  const parsed = freightViewSchema.safeParse(raw);
  return scope === 'BUYER_ORDER' &&
    parsed.success &&
    parsed.data.state !== 'WITHHELD'
    ? parsed.data
    : { state: 'UNKNOWN', amountMinor: null };
}
export function freightLabel(view?: FreightView): string {
  const parsed = freightViewSchema.safeParse(view);
  if (!parsed.success) return 'Freight unknown — refresh cost components';
  view = parsed.data;
  switch (view.state) {
    case 'WITHHELD':
      return 'Freight withheld — buyer-only';
    case 'NOT_REQUIRED':
      return 'No active freight component';
    case 'ESTIMATED':
      return `Estimated freight: ${checkoutMoney(view.amountMinor!)} · Proposal only; not accepted.`;
    case 'ACCEPTED':
      return `Accepted freight: ${checkoutMoney(view.amountMinor!)}`;
    default:
      return 'Freight unknown — refresh cost components';
  }
}
/** Shared display-only reconciliation. It never accepts a quote or authorizes payment. */
export function acceptedLandedTotal(input: {
  goods: unknown;
  charges: unknown;
  freight: unknown;
  total: unknown;
  components: readonly { state: string; amountMinor: string | null }[];
}): string | null {
  const valid = (v: unknown): v is string =>
    typeof v === 'string' && /^\d+$/.test(v);
  if (
    ![input.goods, input.charges, input.freight, input.total].every(valid) ||
    !input.components.length ||
    input.components.some(
      (c) => c.state !== 'ACCEPTED' || !valid(c.amountMinor),
    )
  )
    return null;
  const accepted = input.components.reduce(
    (sum, c) => sum + BigInt(c.amountMinor!),
    0n,
  );
  return accepted === BigInt(input.freight as string) &&
    BigInt(input.goods as string) +
      accepted +
      BigInt(input.charges as string) ===
      BigInt(input.total as string)
    ? String(input.total)
    : null;
}
