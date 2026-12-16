'use client';
import { useEffect, useRef, useState } from 'react';
import { ActionHelp } from '@/components/action-help';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import type { SupplierConsignment } from '@/types/order';
import { vtFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/i18n/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function ConsignmentPacking({
  cargo,
  businessId,
  onSaved,
  disabled = false,
  userId,
}: {
  cargo: SupplierConsignment;
  businessId: string;
  onSaved: () => Promise<void>;
  disabled?: boolean;
  userId?: string;
}) {
  return (
    <ScopedPacking
      key={`${businessId}:${cargo.consignmentId}:${cargo.version}`}
      cargo={cargo}
      userId={userId}
      businessId={businessId}
      onSaved={onSaved}
      disabled={disabled}
    />
  );
}
function ScopedPacking({
  cargo,
  businessId,
  onSaved,
  disabled,
  userId,
}: {
  cargo: SupplierConsignment;
  businessId: string;
  onSaved: () => Promise<void>;
  disabled: boolean;
  userId?: string;
}) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const [selected, setSelected] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const options = (item: SupplierConsignment['items'][number]) =>
    (item.packingProfiles ?? []).filter(
      (p) => !p.archived && p.saleUnitCode === item.unit,
    );
  const chosen = (item: SupplierConsignment['items'][number]) =>
    options(item).find(
      (p) =>
        p.profileId ===
        (selected[item.id] ??
          options(item).find((v) => v.isDefault)?.profileId),
    );
  const complete =
    cargo.items.length > 0 &&
    cargo.items.every((item) => Boolean(item.listingId && chosen(item)));
  const authorized = cargo.supplierId === businessId;
  const save = async () => {
    if (lock.current || !complete || !authorized || disabled || !cargo.version)
      return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await vtFetch<{
        consignment_id: string;
        consignmentVersion: number;
        status: string;
        finalPackedMeasurementRequired: boolean;
      }>(`/api/v1/consignments/${cargo.consignmentId}/packing-plan`, {
        method: 'PUT',
        body: JSON.stringify({
          expectedConsignmentVersion: cargo.version,
          lines: cargo.items.map((item) => {
            const p = chosen(item)!;
            return {
              orderItemId: item.id,
              profileId: p.profileId,
              profileVersion: p.profileVersion,
              quantity: String(item.quantity),
            };
          }),
        }),
      });
      if (!alive.current) return;
      if (
        result.data?.consignment_id !== cargo.consignmentId ||
        result.data.status !== 'SELLER_DECLARED_PLANNING' ||
        result.data.finalPackedMeasurementRequired !== false ||
        !Number.isInteger(result.data.consignmentVersion) ||
        result.data.consignmentVersion <= (cargo.version ?? 0)
      )
        throw Error(
          'Packing response could not be confirmed. Refresh the order before retrying.',
        );
      await onSaved();
      if (!alive.current) return;
      setMessage(
        'Packing declaration saved. Review its totals, then explicitly confirm Packed as shown to stage this cargo.',
      );
    } catch (error) {
      if (!alive.current) return;
      setMessage(
        error instanceof Error
          ? error.message
          : 'Packing could not be saved. Refresh the order before retrying.',
      );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return (
    <section
      className="flex w-full flex-col gap-3 rounded border p-3"
      aria-label={vt('mbb1be3012298', { v0: cargo.supplierName })}
    >
      <h3 className="font-bold">{vt('m5235d492778d')}</h3>
      <p className="text-xs">{vt('md69544223c3c')}</p>
      {cargo.packingVersion ? (
        <>
          <p role="status">
            {vt('md1f1fe6d0c3b')} {cargo.packingVersion}
          </p>
          {authorized && (
            <SavedPackingPlan
              cargo={cargo}
              businessId={businessId}
              userId={userId}
            />
          )}
        </>
      ) : (
        <p>{vt('mb1a1edb4f578')}</p>
      )}
      {!authorized && <p role="alert">{vt('m3ae09709ae41')}</p>}
      <FieldGroup>
        {cargo.items.map((item) => (
          <Field key={item.id}>
            <FieldLabel htmlFor={`packing-${cargo.consignmentId}-${item.id}`}>
              {vt('m6e453533cb26')} {item.productTitle} ({item.quantity}{' '}
              {item.unit})
            </FieldLabel>
            <NativeSelect
              id={`packing-${cargo.consignmentId}-${item.id}`}
              value={chosen(item)?.profileId ?? ''}
              disabled={busy || !authorized || disabled}
              onChange={(e) =>
                setSelected((s) => ({ ...s, [item.id]: e.target.value }))
              }
            >
              <NativeSelectOption value="">
                {vt('m140422de94c6')}
              </NativeSelectOption>
              {options(item).map((p) => (
                <NativeSelectOption key={p.profileId} value={p.profileId}>
                  {p.name} {vt('m01ed56b70902')} {p.profileVersion}
                  {p.isDefault ? vt('ma62f9a592385') : ''}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {(!item.listingId || !options(item).length) && (
              <p role="alert">
                {vt('m8676d75da9a8')}{' '}
                <Link href="/listings">{vt('ma8c18a8eb94f')}</Link>
                {vt('me8294c587b81')}
              </p>
            )}
          </Field>
        ))}
      </FieldGroup>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setMessage('');
          try {
            await onSaved();
          } catch {
            setMessage('Could not refresh the order. Try again before saving.');
          }
        }}
      >
        {vt('mc007797a6e84')}
      </Button>
      <Button
        type="button"
        onClick={() => void save()}
        disabled={
          busy || !complete || !cargo.version || !authorized || disabled
        }
        aria-describedby={`packing-help-${cargo.consignmentId}`}
      >
        {busy ? vt('m7d05fc6f4ddf') : vt('m5bc66bc89192')}
      </Button>
      <ActionHelp
        id={`packing-help-${cargo.consignmentId}`}
        reasons={[
          ...(busy
            ? [
                'Saving the packing declaration. Wait for server confirmation before another action.',
              ]
            : []),
          ...(disabled
            ? [
                'Current order state or an earlier operation is unresolved. Refresh the order and reconcile it before saving packing.',
              ]
            : []),
          ...(!authorized
            ? ['Select this consignment’s seller business to edit packing.']
            : []),
          ...(!cargo.version
            ? [
                'Current consignment version is unavailable. Refresh this order before saving packing.',
              ]
            : []),
          ...(!cargo.items.length
            ? [
                'Booked item details are unavailable. Refresh this order before selecting packing profiles.',
              ]
            : !complete
              ? [
                  'Seller: select a current listing-linked profile with the matching sale unit for every booked item. Manage missing profiles from Listings, then Refresh listing profiles.',
                ]
              : []),
        ]}
        ready={vt('m41cbcf809430')}
      />
      {message && <p role="status">{workflowText(message)}</p>}
    </section>
  );
}

const decimal = z.union([
  z.string().regex(/^\d+(?:\.\d+)?$/),
  z.number().finite().nonnegative(),
]);
export const savedPlanSchema = z.object({
  consignmentId: z.string(),
  consignment_id: z.string(),
  version: z.number().int().positive(),
  status: z.literal('SELLER_DECLARED_PLANNING'),
  package_count: z.number().int().nonnegative(),
  gross_weight_kg_upper_bound: decimal,
  volume_m3: decimal,
  has_partial_pack: z.boolean(),
  lines: z
    .array(
      z.object({
        orderItemId: z.string(),
        profileId: z.string(),
        profileVersion: z.number().int().positive(),
        quantity: decimal,
        saleUnitCode: z.string().min(1),
        unitsPerPack: z.string(),
        lengthMm: z.number().int().positive(),
        widthMm: z.number().int().positive(),
        heightMm: z.number().int().positive(),
        grossWeightGrams: z.number().int().positive(),
        stackable: z.boolean(),
        maxStackHeightMm: z.number().nullable().optional(),
        source: z.string().optional(),
        packageType: z.string(),
      }),
    )
    .min(1),
});
export function useSavedPacking(
  cargo: SupplierConsignment,
  businessId: string,
  userId?: string,
) {
  return useQuery({
    queryKey: [
      'vendor',
      'saved-packing',
      userId ?? '',
      businessId,
      cargo.consignmentId,
      cargo.packingVersion,
      cargo.version,
    ],
    retry: false,
    queryFn: async () => {
      const result = await vtFetch<unknown>(
        `/api/v1/consignments/${cargo.consignmentId}/packing-plan`,
        { cache: 'no-store' },
      );
      const parsed = savedPlanSchema.safeParse(result.data);
      if (
        !parsed.success ||
        parsed.data.consignmentId !== cargo.consignmentId ||
        parsed.data.consignment_id !== cargo.consignmentId ||
        parsed.data.version !== cargo.packingVersion
      )
        throw Error(
          'Saved packing does not match this consignment version. Refresh the order.',
        );
      return parsed.data;
    },
  });
}
export function SavedPackingPlan({
  cargo,
  businessId,
  userId,
}: {
  cargo: SupplierConsignment;
  businessId: string;
  userId?: string;
}) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const query = useSavedPacking(cargo, businessId, userId);
  if (query.isError)
    return (
      <div role="alert">
        {vt('m3fffd74661cb')} {workflowError(query.error.message)}{' '}
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
        >
          {vt('me341eced2b3b')}
        </Button>
      </div>
    );
  if (!query.data || query.isFetching)
    return <p role="status">{vt('m823014fcf3d1')}</p>;
  const plan = query.data;
  return (
    <div
      role="region"
      aria-label={vt('m10219f6680c4')}
      className="rounded border p-3"
    >
      <p>
        {vt('md1f1fe6d0c3b')} {plan.version}: {plan.package_count}{' '}
        {vt('m1d912a79ec92')} {plan.gross_weight_kg_upper_bound}{' '}
        {vt('m98cd7ea4aeeb')} {plan.volume_m3} {vt('m702e81b04830')}
      </p>
      {plan.lines.map((line, i) => (
        <p key={`${line.orderItemId}:${line.profileId}:${i}`}>
          {cargo.items.find((item) => item.id === line.orderItemId)
            ?.productTitle ?? vt('m8727bb1d1aa5')}
          : {line.quantity} {line.saleUnitCode} {vt('m18afd5e4698b')}{' '}
          {line.profileVersion}
        </p>
      ))}
      <p>
        {plan.has_partial_pack ? vt('m18ccf8a837dc') : ''}
        {vt('m2b85d2a56347')}
      </p>
    </div>
  );
}
