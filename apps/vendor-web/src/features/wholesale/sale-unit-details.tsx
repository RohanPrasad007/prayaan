import { declaredPack, packEquivalent } from '@/lib/sale-units';
export function SaleUnitDetails({
  unit,
  unitsPerPack,
  quantity,
  historical = false,
}: {
  unit: string;
  unitsPerPack?: string | null;
  quantity?: string | number;
  historical?: boolean;
}) {
  let pack: string | null = null,
    equivalent = '';
  try {
    pack = declaredPack(unitsPerPack);
    if (pack && quantity !== undefined)
      equivalent = packEquivalent(quantity, pack);
  } catch {
    /* Invalid or undeclared metadata is never inferred. */
  }
  return (
    <div className="text-sm text-muted-foreground">
      <p>
        {historical ? 'Purchased' : 'Sale'} unit: {unit || 'Unavailable'}.{' '}
        {pack
          ? `One declared pack = ${pack} ${unit}.`
          : 'Pack size / conversion unknown.'}
      </p>
      {equivalent && (
        <p>
          {quantity} {unit} = {equivalent} pack equivalents; whole-pack ordering
          is not assumed.
        </p>
      )}
      {historical && (
        <p>
          Pack metadata is the purchase-time snapshot, not the listing’s current
          declaration.
        </p>
      )}
    </div>
  );
}
