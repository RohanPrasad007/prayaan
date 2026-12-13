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
  if (!userId || order.buyerId !== businessId) return null;
  return (
    <section aria-label="Split delivery plans" className="space-y-4">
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
  if (query.isError)
    return (
      <p role="alert">
        Split plan unavailable. Refresh before changing delivery allocations.
      </p>
    );
  if (!query.data) return null;
  const data = query.data;
  if (!data.editable && !data.plan) return null;
  return (
    <article className="space-y-3 rounded-lg border bg-card p-5">
      <h3 className="font-semibold">
        Split delivery · {cargo.supplierName || cargo.consignmentId}
      </h3>
      <p className="text-sm">
        One Buyer, two to four confirmed gates. Approve the entire allocation
        before paying the advance. Each gate adds road distance and service
        time; recalculate and accept full freight after saving. Paid or booked
        orders keep their delivery plan.
      </p>
      <p>
        Total: {data.weightKg} kg · {data.volumeM3} m³ · {data.packageCount}{' '}
        packages.
      </p>
      {data.plan?.drops.map((d) => (
        <p key={d.id}>
          Drop {d.sequence + 1}:{' '}
          {String(d.address.address ?? d.address.city ?? 'Approved gate')} ·{' '}
          {d.plannedWeightKg} kg · {d.plannedPackageCount} packages ·{' '}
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
        <p className="text-sm">
          Allocations are locked after the advance, bank instructions or trip
          booking.
        </p>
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
        {data.plan
          ? 'Edit approved split plan'
          : 'Plan multiple delivery gates'}
      </Button>
    );
  return (
    <form
      onSubmit={form.handleSubmit((v) => save.mutate(v))}
      className="space-y-3"
    >
      {gates.isError ? (
        <p role="alert">Saved gates unavailable. Retry before approval.</p>
      ) : null}
      <fieldset
        disabled={save.isPending || gates.isFetching}
        className="space-y-4"
      >
        {fields.fields.map((field, index) => (
          <fieldset key={field.id} className="space-y-2 rounded border p-3">
            <legend>Drop {index + 1}</legend>
            <label className="block">
              Confirmed Buyer gate
              <select
                aria-label={`Drop ${index + 1} gate`}
                {...form.register(`drops.${index}.gate`)}
                className="ml-2 border p-2"
              >
                <option value="">Choose gate</option>
                {gates.data?.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} · {g.address_line}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Weight (kg)
              <input
                aria-label={`Drop ${index + 1} weight`}
                inputMode="decimal"
                {...form.register(`drops.${index}.weight`)}
                className="ml-2 border p-2"
              />
            </label>
            <label className="block">
              Volume (m³)
              <input
                aria-label={`Drop ${index + 1} volume`}
                inputMode="decimal"
                {...form.register(`drops.${index}.volume`)}
                className="ml-2 border p-2"
              />
            </label>
            <label className="block">
              Packages
              <input
                aria-label={`Drop ${index + 1} packages`}
                inputMode="numeric"
                {...form.register(`drops.${index}.packages`)}
                className="ml-2 border p-2"
              />
            </label>
            {data.items.map((item, j) => (
              <label className="block" key={item.orderItemId}>
                {item.title ?? item.orderItemId} ({item.unitCode})
                <input
                  aria-label={`Drop ${index + 1} item ${j + 1}`}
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
                Remove drop {index + 1}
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
            Add delivery gate
          </Button>
        )}
        <label className="block">
          <input type="checkbox" {...form.register('approved')} /> I approve
          this complete gate order and allocation before the advance and will
          review recalculated full freight.
        </label>
        <p className="text-sm">
          Every parent item, kilogram, cubic metre and package must be allocated
          exactly. Enter zero explicitly where a loaded item is not intended for
          a gate.
        </p>
        <Button type="submit">Approve complete split plan</Button>
      </fieldset>
      {Object.keys(form.formState.errors).length > 0 && (
        <p role="alert">
          Check every gate and numeric allocation, and explicitly approve the
          complete plan.
        </p>
      )}
      {save.isError && <p role="alert">{save.error.message}</p>}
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
  if (query.isError)
    return (
      <p role="alert">
        Drop receipts unavailable. Refresh before sharing a code.
      </p>
    );
  if (!query.data) return null;
  return (
    <div className="space-y-3">
      <h4 className="font-semibold">Individual drop receipts</h4>
      {query.data.drops.map((d) => (
        <div key={d.id} className="rounded border p-3">
          <p>
            Drop {d.sequence + 1}: {String(d.address.address ?? d.address.city)}
          </p>
          <p>
            Measured:{' '}
            {d.measurement
              ? `${d.measurement.weightKg} kg · ${d.measurement.packageCount} packages · ${d.measurement.status}`
              : 'Not recorded'}
          </p>
          {d.measurement?.items.map((i) => (
            <p key={i.orderItemId}>
              {i.title ?? i.orderItemId}: {i.quantity}
            </p>
          ))}
          {d.prepared && <DropProofs tripId={tripId} dropId={d.id} />}
          {d.receipt ? (
            <p>
              Receiver signed: {new Date(d.receipt.verifiedAt).toLocaleString()}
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
                Issue receipt code for drop {d.sequence + 1}
              </Button>
              {code?.dropId === d.id && (
                <p role="status">
                  Private receiver code: <strong>{code.value}</strong> · valid
                  five minutes. Share only after receiving the allocated goods
                  at this gate; Driver verification confirms this receipt.
                </p>
              )}
            </>
          )}
        </div>
      ))}
      {issue.isError && <p role="alert">{issue.error.message}</p>}
      <p>
        Actual cargo not yet unloaded:{' '}
        {query.data.remaining?.weightKg ?? 'Unknown'} kg ·{' '}
        {query.data.remaining?.packageCount ?? 'Unknown'} packages. Any
        Fleet-accounted shortage remains separate from physical unloads.
      </p>
      <p>
        Sharing a gate’s PIN confirms receipt of its allocated goods when the
        assigned Driver verifies it. Each gate has its own final receipt; the
        parent completes after all drops and required quantity reconciliation.
        No extra Buyer email confirmation is required.
      </p>
    </div>
  );
}

function DropProofs({ tripId, dropId }: { tripId: string; dropId: string }) {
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
        Review this drop’s private proof photos
      </Button>
      {read.data?.map((p) => (
        <a
          className="ml-3 underline"
          key={p.kind}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {p.kind} · link expires in 60 seconds
        </a>
      ))}
      {read.isError && (
        <p role="alert">
          Proof photos unavailable. Retry before issuing a receipt.
        </p>
      )}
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
        I approve restoring the original single delivery gate and recalculating
        freight before the advance.
      </label>
      <Button
        variant="outline"
        disabled={!approved || retire.isPending}
        onClick={() => retire.mutate()}
      >
        Remove split plan and restore original gate
      </Button>
      {retire.isError && <p role="alert">{retire.error.message}</p>}
    </div>
  );
}
