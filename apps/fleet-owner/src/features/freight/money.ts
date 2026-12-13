export function minorUnits(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
    return String(value);
  if (typeof value === 'string' && /^\d+$/.test(value))
    return BigInt(value).toString();
  return undefined;
}

export function formatFreightMinor(value: string): string {
  const amount = BigInt(value);
  const fraction = amount % 100n;
  return `₹${(amount / 100n).toLocaleString('en-IN')}${fraction ? `.${fraction.toString().padStart(2, '0')}` : ''}`;
}
