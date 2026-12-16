'use client';
import { declaredPack, packEquivalent } from '@/lib/sale-units';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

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
        {historical ? vt('m5fa14d9aa523') : vt('m3f2500b82dab')}{' '}
        {vt('m39afa24468d4')} {unit || vt('mca1844969742')}.{' '}
        {pack
          ? vt('me6be90ca0d18', { v0: pack, v1: unit })
          : vt('m9d9f6bff946c')}
      </p>
      {equivalent && (
        <p>
          {quantity} {unit} = {equivalent} {vt('mb0de332f5dc9')}
        </p>
      )}
      {historical && <p>{vt('me055e32e2d98')}</p>}
    </div>
  );
}
