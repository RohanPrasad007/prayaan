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
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
        {vt('m2ba3d833e735')}
      </Button>
      {open && (
        <>
          <p>{vt('m960abae4f80d')}</p>
          {query.isPending ? (
            <p role="status">{vt('mc166597e6ff1')}</p>
          ) : query.isError ? (
            <div role="alert">
              {workflowError(query.error.message)}
              <Button
                type="button"
                onClick={() => {
                  void query.refetch();
                }}
              >
                {vt('m9c6c220adef2')}
              </Button>
            </div>
          ) : !physical ? (
            <p>{vt('mf237c5e07bf2')}</p>
          ) : (
            <>
              <label htmlFor={`${id}-quantity`}>
                {vt('me4175dffae45')}
                {unit})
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
              <label htmlFor={`${id}-target`}>{vt('me0b1fa45a69d')}</label>
              <NativeSelect
                id={`${id}-target`}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <NativeSelectOption value="">
                  {vt('m5af5b7d65e75')}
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
