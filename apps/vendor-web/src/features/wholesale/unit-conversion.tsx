'use client';
import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';
import { toBackendUnit } from '@/lib/unit-adapter';
import { quantityUnits, quantityText } from '@/lib/sale-units';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
const definitions = z.array(
  z.object({
    code: z.string(),
    dimension: z.string(),
    to_base_factor: z.string().regex(/^\d+(\.\d{1,8})?$/),
  }),
);
function factor(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100000000n + BigInt(fraction.padEnd(8, '0'));
}
export function convertedQuantity(
  quantity: string,
  source: string,
  target: string,
) {
  const q = quantityUnits(quantity),
    from = factor(source),
    to = factor(target);
  if (from <= 0n || to <= 0n) throw Error('Unit factor unavailable.');
  return `${(q * from) % to === 0n ? '' : '≈'}${quantityText((q * from) / to)}`;
}
export function UnitConversion(props: {
  unit: string;
  quantity: string | number;
  userId: string;
  businessId: string;
}) {
  if (!props.userId || !props.businessId) return null;
  return (
    <ScopedConversion
      key={`${props.userId}:${props.businessId}:${props.unit}:${props.quantity}`}
      {...props}
    />
  );
}
function ScopedConversion({
  unit,
  quantity,
  userId,
  businessId,
}: {
  unit: string;
  quantity: string | number;
  userId: string;
  businessId: string;
}) {
  const id = useId(),
    [open, setOpen] = useState(false),
    [amount, setAmount] = useState(String(quantity)),
    [target, setTarget] = useState('');
  const query = useQuery({
    queryKey: ['sale-unit-definitions', userId, businessId],
    enabled: open,
    retry: false,
    staleTime: 300000,
    queryFn: async () => {
      const response = await vtFetch('/api/v1/reference/units');
      const parsed = definitions.safeParse(response.data);
      if (
        !parsed.success ||
        parsed.data.some((u) => factor(u.to_base_factor) <= 0n)
      )
        throw Error('Authoritative unit definitions are unavailable.');
      return parsed.data;
    },
  });
  let sourceCode = '';
  try {
    sourceCode = toBackendUnit(unit);
  } catch {
    /* Unknown sale unit is not guessed. */
  }
  const source = query.data?.find((u) => u.code === sourceCode),
    targetUnit = query.data?.find((u) => u.code === target);
  const physical = Boolean(
    source && ['MASS', 'VOLUME'].includes(source.dimension),
  );
  let result = '';
  try {
    if (
      physical &&
      source &&
      targetUnit &&
      source.dimension === targetUnit.dimension
    )
      result = convertedQuantity(
        amount,
        source.to_base_factor,
        targetUnit.to_base_factor,
      );
  } catch {
    result = 'Enter a valid nonnegative quantity with at most four places.';
  }
  return (
    <div className="flex flex-col gap-2 rounded border p-3 text-sm">
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen((v) => !v)}
      >
        Compare quantities in another unit
      </Button>
      {open && (
        <>
          <p>
            Comparison only: purchase quantity, sale unit and price stay
            unchanged. Conversion uses published API unit factors within the
            same physical dimension.
          </p>
          {query.isPending ? (
            <p role="status">Loading unit definitions…</p>
          ) : query.isError ? (
            <div role="alert">
              {query.error.message}
              <Button
                type="button"
                onClick={() => {
                  void query.refetch();
                }}
              >
                Retry unit definitions
              </Button>
            </div>
          ) : !physical ? (
            <p>
              No automatic conversion exists between packaging counts
              (bag/box/carton/piece) or unknown dimensions. Use only the
              seller’s explicit units-per-pack declaration.
            </p>
          ) : (
            <>
              <label htmlFor={`${id}-quantity`}>
                Quantity to compare ({unit})
              </label>
              <Input
                id={`${id}-quantity`}
                value={amount}
                inputMode="decimal"
                onChange={(e) => setAmount(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
              />
              <label htmlFor={`${id}-target`}>Comparison unit</label>
              <NativeSelect
                id={`${id}-target`}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <NativeSelectOption value="">
                  Select a same-dimension unit
                </NativeSelectOption>
                {query.data
                  ?.filter((u) => u.dimension === source?.dimension)
                  .map((u) => (
                    <NativeSelectOption key={u.code} value={u.code}>
                      {u.code}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
              {result && (
                <p role="status">
                  {amount} {unit} → {result} {target}
                </p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
