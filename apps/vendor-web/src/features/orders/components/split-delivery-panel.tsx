'use client';
import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@vt/ui/components/button';
import { vtFetch, generateIdempotencyKey } from '@/lib/api-client';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { receiptTrip } from '../receipt-trip';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

const qty = z.string().regex(/^\d{1,14}(?:\.\d{1,4})?$/);
const schema = z.object({
  approved: z.boolean().refine((v) => v, 'Explicit approval is required'),
  drops: z
    .array(
      z.object({
        gate: z.string().min(1),
        weight: z.string().regex(/^\d{1,10}(?:\.\d{1,3})?$/),
        volume: z.string().regex(/^\d{1,14}(?:\.\d{1,6})?$/),
        packages: z.string().regex(/^\d{1,7}$/),
        items: z.array(z.object({ orderItemId: z.string(), quantity: qty })),
      }),
    )
    .min(2)
    .max(4),
});
type Form = z.infer<typeof schema>;
type Item = {
  orderItemId: string;
  quantity: string;
  title?: string;
  unitCode?: string;
};
type Drop = {
  id: string;
  sequence: number;
  address: Record<string, unknown>;
  plannedWeightKg: string;
  plannedVolumeM3: string;
  plannedPackageCount: number;
  items: Item[];
};
type Plan = { id: string; version: number; drops: Drop[] };
type Snapshot = {
  consignmentId: string;
  buyerBusinessId: string;
  orderVersion: number;
  consignmentVersion: number;
  latestPlanVersion: number;
  weightKg: string;
  volumeM3: string;
  packageCount: number;
  items: Item[];
  editable: boolean;
  plan: Plan | null;
};
type Gate = {
  id: string;
  business_id: string;
  kind: string;
  current_version: number;
  confirmation_status: string;
  label: string;
  address_line: string | null;
};
type Execution = {
  remaining: { weightKg: string; packageCount: number; items: Item[] };
  drops: (Drop & {
    measurement: {
      weightKg: string;
      packageCount: number;
      status: string;
      items: Item[];
    } | null;
    prepared: { evidenceId: string } | null;
    receipt: { verifiedAt: string } | null;
  })[];
};
export function SplitDeliveryPanel({
  order,
  userId,
  businessId,
  onSaved,
}: {
  order: AggregateOrder;
  userId: string;
  businessId: string;
  onSaved: () => Promise<void>;
}) {
  const vt = useWorkflowMessages();

  if (!userId || order.buyerId !== businessId) return null;
  return (
    <section aria-label={vt('m6c33f4f226c1')} className="space-y-4">
      {order.consignments
        .filter((c) => !c.sellerDispatch)
        .map((c) => (
          <CargoPlan
            key={`${userId}:${businessId}:${c.consignmentId}`}
            order={order}
            cargo={c}
            userId={userId}
            businessId={businessId}
            onSaved={onSaved}
          />
        ))}
    </section>
  );
}
function CargoPlan({
  order,
  cargo,
  userId,
  businessId,
  onSaved,
}: {
  order: AggregateOrder;
  cargo: SupplierConsignment;
  userId: string;
  businessId: string;
  onSaved: () => Promise<void>;
}) {
  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['vendor', 'split-plan', userId, businessId, cargo.consignmentId],
    queryFn: async () =>
      (
        await vtFetch<Snapshot>(
          `/api/v1/consignments/${cargo.consignmentId}/split-plan`,
        )
      ).data,
    refetchOnWindowFocus: false,
  });
  const trip = receiptTrip(order, cargo);
  if (query.isError) return <p role="alert">{vt('m031282f45d69')}</p>;
  if (!query.data) return null;
  const data = query.data;
  if (!data.editable && !data.plan) return null;
  return (
    <article className="space-y-3 rounded-lg border bg-card p-5">
      <h3 className="font-semibold">
        {vt('maea155da9935')} {cargo.supplierName || cargo.consignmentId}
      </h3>
      <p className="text-sm">{vt('m72fcb02e2eed')}</p>
      <p>
        {vt('m18e872be2359')} {data.weightKg} {vt('m3fb505e73c76')}{' '}
        {data.volumeM3} m³ · {data.packageCount} {vt('m4b2249b3ad8a')}
      </p>
      {data.plan?.drops.map((d) => (
        <p key={d.id}>
          {vt('mc8af9ae37a48')} {d.sequence + 1}:{' '}
          {String(d.address.address ?? d.address.city ?? vt('m8854aa1f1f22'))} ·{' '}
          {d.plannedWeightKg} {vt('m3fb505e73c76')} {d.plannedPackageCount}{' '}
          {vt('m704d628f4466')}{' '}
          {d.items
            .map(
              (i) =>
                `${i.quantity} ${data.items.find((x) => x.orderItemId === i.orderItemId)?.title ?? i.orderItemId}`,
            )
            .join(', ')}
        </p>
      ))}
      {data.editable ? (
        <PlanForm
          key={`${data.consignmentVersion}:${data.orderVersion}:${data.latestPlanVersion}`}
          data={data}
          userId={userId}
          businessId={businessId}
          onSaved={async () => {
            await query.refetch();
            await onSaved();
          }}
        />
      ) : (
        <p className="text-sm">{vt('m463daf2875c8')}</p>
      )}
      {data.plan && data.editable && (
        <RetirePlan
          key={`retire:${data.consignmentVersion}`}
          data={data}
          onSaved={async () => {
            await query.refetch();
            await onSaved();
          }}
        />
      )}
      {data.plan && trip.state === 'RESOLVED' && (
        <SplitReceipts
          key={trip.tripId}
          tripId={trip.tripId}
          consignmentId={cargo.consignmentId}
          userId={userId}
          businessId={businessId}
        />
      )}
    </article>
  );
}
function PlanForm({
  data,
  userId,
  businessId,
  onSaved,
}: {
  data: Snapshot;
  userId: string;
  businessId: string;
  onSaved: () => Promise<void>;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [open, setOpen] = useState(false),
    cache = useQueryClient(),
    attempt = useRef<{ body: string; key: string } | null>(null);
  const gates = useQuery({
    queryKey: ['vendor', 'split-gates', userId, businessId],
    enabled: open,
    queryFn: async () =>
      (
        await vtFetch<Gate[]>(`/api/v1/businesses/${businessId}/locations`)
      ).data.filter(
        (g) =>
          g.business_id === businessId &&
          g.kind === 'DELIVERY_GATE' &&
          g.confirmation_status === 'USER_CONFIRMED',
      ),
    refetchOnWindowFocus: false,
  });
  const blank = () => ({
    gate: '',
    weight: '',
    volume: '',
    packages: '',
    items: data.items.map((i) => ({
      orderItemId: i.orderItemId,
      quantity: '',
    })),
  });
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      approved: false,
      drops: data.plan?.drops.map((d) => ({
        gate: String(d.address.sourceLocationId ?? ''),
        weight: d.plannedWeightKg,
        volume: d.plannedVolumeM3,
        packages: String(d.plannedPackageCount),
        items: data.items.map((i) => ({
          orderItemId: i.orderItemId,
          quantity:
            d.items.find((a) => a.orderItemId === i.orderItemId)?.quantity ??
            '0',
        })),
      })) ?? [blank(), blank()],
    },
  });
  const fields = useFieldArray({ control: form.control, name: 'drops' });
  const save = useMutation({
    mutationFn: async (values: Form) => {
      const body = JSON.stringify({
        expectedOrderVersion: data.orderVersion,
        expectedConsignmentVersion: data.consignmentVersion,
        expectedPlanVersion: data.latestPlanVersion,
        approved: true,
        drops: values.drops.map((d) => {
          const gate = gates.data?.find((g) => g.id === d.gate);
          if (!gate)
            throw Error('Choose a current confirmed gate for every drop.');
          return {
            location: { locationId: gate.id, version: gate.current_version },
            plannedWeightKg: d.weight,
            plannedVolumeM3: d.volume,
            plannedPackageCount: Number(d.packages),
            items: d.items,
          };
        }),
      });
      if (attempt.current?.body !== body) {
        const current = (
          await vtFetch<Snapshot>(
            `/api/v1/consignments/${data.consignmentId}/split-plan`,
          )
        ).data;
        if (
          !current.editable ||
          current.consignmentVersion !== data.consignmentVersion ||
          current.orderVersion !== data.orderVersion ||
          current.latestPlanVersion !== data.latestPlanVersion
        )
          throw Error(
            'Order or split plan changed. Refresh before approving again.',
          );
        attempt.current = {
          body,
          key: generateIdempotencyKey('approve-split'),
        };
      }
      await vtFetch(`/api/v1/consignments/${data.consignmentId}/split-plan`, {
        method: 'PUT',
        body,
        idempotencyKey: attempt.current.key,
      });
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['vendor'] });
      await onSaved();
    },
  });
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        {data.plan ? vt('m3c64686bcb7f') : vt('m09d67aea4b50')}
      </Button>
    );
  return (
    <form
      onSubmit={form.handleSubmit((v) => save.mutate(v))}
      className="space-y-3"
    >
      {gates.isError ? <p role="alert">{vt('m357b55034a35')}</p> : null}
      <fieldset
        disabled={save.isPending || gates.isFetching}
        className="space-y-4"
      >
        {fields.fields.map((field, index) => (
          <fieldset key={field.id} className="space-y-2 rounded border p-3">
            <legend>
              {vt('mc8af9ae37a48')} {index + 1}
            </legend>
            <label className="block">
              {vt('m48c1c62bc8c1')}
              <select
                aria-label={vt('m1aaca4d803dc', { v0: index + 1 })}
                {...form.register(`drops.${index}.gate`)}
                className="ml-2 border p-2"
              >
                <option value="">{vt('m6ce0cad8e6db')}</option>
                {gates.data?.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} · {g.address_line}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              {vt('mb48ca1a31a0f')}
              <input
                aria-label={vt('m71a1f0bc7800', { v0: index + 1 })}
                inputMode="decimal"
                {...form.register(`drops.${index}.weight`)}
                className="ml-2 border p-2"
              />
            </label>
            <label className="block">
              {vt('m6a6f1797e792')}
              <input
                aria-label={vt('mffdadebb59f5', { v0: index + 1 })}
                inputMode="decimal"
                {...form.register(`drops.${index}.volume`)}
                className="ml-2 border p-2"
              />
            </label>
            <label className="block">
              {vt('m40a2085371b8')}
              <input
                aria-label={vt('m2d2e8b71704e', { v0: index + 1 })}
                inputMode="numeric"
                {...form.register(`drops.${index}.packages`)}
                className="ml-2 border p-2"
              />
            </label>
            {data.items.map((item, j) => (
              <label className="block" key={item.orderItemId}>
                {item.title ?? item.orderItemId} ({item.unitCode})
                <input
                  aria-label={vt('mb43ae3c389d5', { v0: index + 1, v1: j + 1 })}
                  inputMode="decimal"
                  {...form.register(`drops.${index}.items.${j}.quantity`)}
                  className="ml-2 border p-2"
                />
              </label>
            ))}
            {fields.fields.length > 2 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => fields.remove(index)}
              >
                {vt('m21a1d3dbce44')} {index + 1}
              </Button>
            )}
          </fieldset>
        ))}
        {fields.fields.length < 4 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => fields.append(blank())}
          >
            {vt('mb30daf0c470f')}
          </Button>
        )}
        <label className="block">
          <input type="checkbox" {...form.register('approved')} />{' '}
          {vt('m15fe5c8b9f49')}
        </label>
        <p className="text-sm">{vt('m6975cacc9a97')}</p>
        <Button type="submit">{vt('m0e46b55d61cf')}</Button>
      </fieldset>
      {Object.keys(form.formState.errors).length > 0 && (
        <p role="alert">{vt('mc6cb7b01ab39')}</p>
      )}
      {save.isError && <p role="alert">{workflowError(save.error)}</p>}
    </form>
  );
}
function SplitReceipts({
  tripId,
  consignmentId,
  userId,
  businessId,
}: {
  tripId: string;
  consignmentId: string;
  userId: string;
  businessId: string;
}) {
  const workflowError = useWorkflowError();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const [code, setCode] = useState<{ dropId: string; value: string } | null>(
    null,
  );
  const query = useQuery({
    queryKey: [
      'vendor',
      'split-execution',
      userId,
      businessId,
      tripId,
      consignmentId,
    ],
    queryFn: async () =>
      (
        await vtFetch<Execution>(
          `/api/v1/trips/${tripId}/consignments/${consignmentId}/split-execution`,
        )
      ).data,
    refetchInterval: 15000,
  });
  const issue = useMutation({
    mutationFn: async (dropId: string) =>
      (
        await vtFetch<{ code: string }>(
          `/api/v1/trips/${tripId}/split-drops/${dropId}/receipt-code`,
          { method: 'POST', body: '{}' },
        )
      ).data,
    onSuccess: (data, dropId) => setCode({ dropId, value: data.code }),
  });
  if (query.isError) return <p role="alert">{vt('mc3490b990b9a')}</p>;
  if (!query.data) return null;
  return (
    <div className="space-y-3">
      <h4 className="font-semibold">{vt('me7c015c03b70')}</h4>
      {query.data.drops.map((d) => (
        <div key={d.id} className="rounded border p-3">
          <p>
            {vt('mc8af9ae37a48')} {d.sequence + 1}:{' '}
            {String(d.address.address ?? d.address.city)}
          </p>
          <p>
            {vt('md0a1c3322970')}{' '}
            {d.measurement
              ? vt('mc4af3ba86cc8', {
                  v0: d.measurement.weightKg,
                  v1: d.measurement.packageCount,
                  v2: d.measurement.status,
                })
              : vt('mb37c7879f6c3')}
          </p>
          {d.measurement?.items.map((i) => (
            <p key={i.orderItemId}>
              {i.title ?? i.orderItemId}: {i.quantity}
            </p>
          ))}
          {d.prepared && <DropProofs tripId={tripId} dropId={d.id} />}
          {d.receipt ? (
            <p>
              {vt('m99f0784f5ab1')}{' '}
              {new Date(d.receipt.verifiedAt).toLocaleString(workflowLocale)}
            </p>
          ) : (
            <>
              <Button
                disabled={
                  !d.prepared ||
                  !d.measurement ||
                  !['RECORDED', 'RESOLVED'].includes(d.measurement.status) ||
                  issue.isPending ||
                  query.isFetching
                }
                onClick={() => issue.mutate(d.id)}
              >
                {vt('m69089af4ea20')} {d.sequence + 1}
              </Button>
              {code?.dropId === d.id && (
                <p role="status">
                  {vt('m6c8b7b895928')} <strong>{code.value}</strong>{' '}
                  {vt('m43c9cdd91188')}
                </p>
              )}
            </>
          )}
        </div>
      ))}
      {issue.isError && <p role="alert">{workflowError(issue.error)}</p>}
      <p>
        {vt('m15367c6e822a')}{' '}
        {query.data.remaining?.weightKg ?? vt('mb764cdc0eab7')}{' '}
        {vt('m3fb505e73c76')}{' '}
        {query.data.remaining?.packageCount ?? vt('mb764cdc0eab7')}{' '}
        {vt('m13d397e4bb70')}
      </p>
      <p>{vt('m4ba11c5a0df6')}</p>
    </div>
  );
}

function DropProofs({ tripId, dropId }: { tripId: string; dropId: string }) {
  const vt = useWorkflowMessages();

  const read = useMutation({
    mutationFn: async () =>
      (
        await vtFetch<
          { kind: string; url: string; expiresInSeconds: number }[]
        >(`/api/v1/trips/${tripId}/split-drops/${dropId}/proofs`)
      ).data,
  });
  return (
    <div>
      <Button
        variant="outline"
        disabled={read.isPending}
        onClick={() => read.mutate()}
      >
        {vt('md2c52dd32b5d')}
      </Button>
      {read.data?.map((p) => (
        <a
          className="ml-3 underline"
          key={p.kind}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {p.kind} {vt('m2ac2b4d88f0b')}
        </a>
      ))}
      {read.isError && <p role="alert">{vt('ma0470a1b8d3b')}</p>}
    </div>
  );
}

function RetirePlan({
  data,
  onSaved,
}: {
  data: Snapshot;
  onSaved: () => Promise<void>;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [approved, setApproved] = useState(false),
    attempt = useRef(generateIdempotencyKey('retire-split'));
  const retire = useMutation({
    mutationFn: () =>
      vtFetch(`/api/v1/consignments/${data.consignmentId}/split-plan`, {
        method: 'DELETE',
        idempotencyKey: attempt.current,
        body: JSON.stringify({
          expectedOrderVersion: data.orderVersion,
          expectedConsignmentVersion: data.consignmentVersion,
          expectedPlanVersion: data.latestPlanVersion,
          approved: true,
        }),
      }),
    onSuccess: onSaved,
  });
  return (
    <div className="space-y-2 rounded border p-3">
      <label className="block">
        <input
          type="checkbox"
          checked={approved}
          disabled={retire.isPending}
          onChange={(e) => setApproved(e.target.checked)}
        />{' '}
        {vt('mc7b541eaa956')}
      </label>
      <Button
        variant="outline"
        disabled={!approved || retire.isPending}
        onClick={() => retire.mutate()}
      >
        {vt('ma457fceaf1ea')}
      </Button>
      {retire.isError && <p role="alert">{workflowError(retire.error)}</p>}
    </div>
  );
}
