const precision = 10000n;
export function quantityUnits(value: string | number): bigint {
  const text = String(value);
  if (!/^(0|[1-9]\d{0,9})(\.\d{1,4})?$/.test(text))
    throw Error(
      'Quantity must be a nonnegative decimal with at most four places.',
    );
  const [whole, fraction = ''] = text.split('.');
  return BigInt(whole) * precision + BigInt(fraction.padEnd(4, '0'));
}
export function quantityText(value: bigint): string {
  const fraction = (value % precision)
    .toString()
    .padStart(4, '0')
    .replace(/0+$/, '');
  return `${value / precision}${fraction ? '.' + fraction : ''}`;
}
export function declaredPack(value: unknown): string | null {
  if (value == null || value === '') return null;
  const text = String(value);
  if (quantityUnits(text) <= 0n)
    throw Error('Sale units per pack must be greater than zero.');
  return text;
}
export function packEquivalent(
  quantity: string | number,
  pack: string,
): string {
  const q = quantityUnits(quantity),
    p = quantityUnits(pack);
  if (p === 0n) throw Error('Pack conversion unavailable.');
  return `${(q * precision) % p === 0n ? '' : '≈'}${quantityText((q * precision) / p)}`;
}
