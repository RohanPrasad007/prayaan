/** Keep server int8 minor amounts exact even above JavaScript's safe integer. */
export function checkoutMoney(minor: string): string {
  if (!/^\d+$/.test(minor)) throw new Error('Invalid server price');
  const amount = BigInt(minor);
  return `₹${(amount / 100n).toLocaleString('en-IN')}.${String(amount % 100n).padStart(2, '0')}`;
}
