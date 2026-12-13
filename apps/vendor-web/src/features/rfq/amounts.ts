import { rupeesToMinor } from '@/lib/money-adapter';

export function rfqLineMinor(unitPriceMinor: string, quantity: number): string {
  if (
    !/^\d+$/.test(unitPriceMinor) ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity > 1_000_000_000 ||
    !/^\d+(\.\d{1,4})?$/.test(String(quantity))
  )
    throw new Error(
      'Enter a positive quantity with at most four decimal places.',
    );
  // Same four-place quantity scale and half-up paise rounding as the API.
  const scaled = BigInt(Math.round(quantity * 10_000));
  return ((BigInt(unitPriceMinor) * scaled + 5_000n) / 10_000n).toString();
}
export function rfqInputLineMinor(price: number, quantity: number): string {
  if (!Number.isFinite(price) || price <= 0)
    throw new Error('Enter a price greater than zero.');
  return rfqLineMinor(String(rupeesToMinor(price)), quantity);
}
export function rfqMoney(minor: string): string {
  if (!/^\d+$/.test(minor)) throw new Error('Quotation amount is unavailable.');
  const amount = BigInt(minor);
  return `₹${(amount / 100n).toLocaleString('en-IN')}.${String(amount % 100n).padStart(2, '0')}`;
}
