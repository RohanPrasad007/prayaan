'use client';
import { useId, useRef, useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ActionHelp } from '@/components/action-help';
import type { SupplierConsignment } from '@/types/order';
import { useSavedPacking, savedPlanSchema } from './consignment-packing';
import { vtFetch } from '@/lib/api-client';

type Plan = z.infer<typeof savedPlanSchema>;
export type ProfileConfirmation = {
  mode: 'PROFILE';
  expectedConsignmentVersion: number;
  expectedPackingVersion: number;
  sellerConfirmed: true;
  requiredBodyType: string | null;
  requiresRefrigeration: boolean;
  isHazmat: boolean;
};
export function ProfileReadiness({
  cargo,
  businessId,
  userId,
  showSummary = true,
  blocked,
  onConfirm,
  onChangePacking,
}: {
  cargo: SupplierConsignment;
  businessId: string;
  userId?: string;
  showSummary?: boolean;
  blocked: boolean;
  onConfirm: (input: ProfileConfirmation) => Promise<unknown>;
  onChangePacking: (input: unknown) => Promise<unknown>;
}) {
  const query = useSavedPacking(cargo, businessId, userId),
    id = useId();
  const confirmLock = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false),
    [editing, setEditing] = useState(false);
  const [body, setBody] = useState(
      cargo.cargoRequirements?.requiredBodyType ?? '',
    ),
    [cold, setCold] = useState(
      cargo.cargoRequirements?.requiresRefrigeration == null
        ? ''
        : cargo.cargoRequirements.requiresRefrigeration
          ? 'yes'
          : 'no',
    ),
    [hazard, setHazard] = useState(
      cargo.cargoRequirements?.isHazmat == null
        ? ''
        : cargo.cargoRequirements.isHazmat
          ? 'yes'
          : 'no',
    );
  if (query.isPending || query.isFetching)
    return (
      <p role="status">Loading the saved packing version for confirmation…</p>
    );
  if (query.isError || !query.data)
    return (
      <div role="alert">
        Saved packing unavailable. {query.error?.message}
        <Button variant="outline" onClick={() => void query.refetch()}>
          Retry saved packing for readiness
        </Button>
      </div>
    );
  const plan = query.data;
  const reasons = [
    ...(blocked || confirming
      ? [
          'A current read or earlier operation must be resolved before confirming.',
        ]
      : []),
    ...(!cargo.version ? ['Refresh the current shipment version.'] : []),
    ...(body.trim().length === 1
      ? ['Use at least two characters for body type, or leave it empty.']
      : []),
    ...(cold === '' || hazard === ''
      ? [
          'Explicitly declare refrigeration and hazardous-cargo requirements; unknown is not No.',
        ]
      : []),
    ...(!confirmed
      ? [
          'Confirm that cargo matches these full outer-package allowances and is staged at the exact booked pickup gate.',
        ]
      : []),
    ...(editing
      ? ['Finish or close the shipment-only packing change before confirming.']
      : []),
  ];
  return (
    <section
      aria-label="Profile packing readiness"
      className="space-y-3 rounded border p-3"
    >
      {showSummary && (
        <>
          <h4 className="font-semibold">Packing and pickup readiness</h4>
          <p>
            Saved packing version {plan.version}: {plan.package_count} full
            outer packages · {plan.gross_weight_kg_upper_bound} kg gross-weight
            allowance · {plan.volume_m3} m³ reserved volume.
          </p>
          {plan.lines.map((line, i) => (
            <p key={i}>
              {cargo.items.find((item) => item.id === line.orderItemId)
                ?.productTitle ?? 'Booked item'}
              : {String(line.quantity)} {line.saleUnitCode}; profile{' '}
              {line.profileId.slice(0, 8)} v{line.profileVersion}
              {line.source === 'SHIPMENT_SPECIFIC'
                ? ' · shipment-only declaration'
                : ''}
              .
            </p>
          ))}
          <p>
            {plan.has_partial_pack
              ? 'Partial packs reserve one complete outer package’s volume and gross-weight allowance. Commercial sale quantities above remain unchanged.'
              : 'Full-pack allowances reserve declared outer-package space.'}{' '}
            These are Seller-confirmed profile totals, not scale measurements or
            issuer verification. Fleet must review floor, stacking, orientation
            and door clearance; no package-equivalent conversion is invented.
          </p>
        </>
      )}
      <label className="block" htmlFor={`${id}-body`}>
        Required body type (optional)
      </label>
      <Input
        id={`${id}-body`}
        value={body}
        disabled={blocked}
        maxLength={80}
        onChange={(e) => {
          setBody(e.target.value);
          setConfirmed(false);
        }}
      />
      {(
        [
          ['cold', 'Refrigeration required', cold, setCold],
          ['hazard', 'Hazardous cargo', hazard, setHazard],
        ] as const
      ).map(([key, label, value, set]) => (
        <label key={key} className="block" htmlFor={`${id}-${key}`}>
          {label}
          <select
            id={`${id}-${key}`}
            className="ml-2 max-w-full rounded border p-2"
            value={value}
            disabled={blocked}
            onChange={(e) => {
              set(e.target.value);
              setConfirmed(false);
            }}
          >
            <option value="">Choose the actual requirement</option>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </label>
      ))}
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={blocked || editing}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        Cargo is packed as shown and staged at the exact booked pickup gate. I
        confirm these declared allowances; I am not reporting scale
        measurements.
      </label>
      <ActionHelp id={`${id}-help`} reasons={reasons} />
      <Button
        className="h-auto max-w-full whitespace-normal"
        aria-describedby={`${id}-help`}
        disabled={reasons.length > 0}
        onClick={async () => {
          if (confirmLock.current || blocked || reasons.length) return;
          confirmLock.current = true;
          setConfirming(true);
          try {
            await onConfirm({
              mode: 'PROFILE',
              expectedConsignmentVersion: cargo.version!,
              expectedPackingVersion: plan.version,
              sellerConfirmed: true,
              requiredBodyType: body.trim() || null,
              requiresRefrigeration: cold === 'yes',
              isHazmat: hazard === 'yes',
            });
          } finally {
            confirmLock.current = false;
            setConfirming(false);
          }
        }}
      >
        Packed as shown · confirm readiness
      </Button>
      {String(cargo.backendStatus ?? cargo.status).toUpperCase() ===
      'PENDING' ? (
        <Button
          className="h-auto max-w-full whitespace-normal"
          type="button"
          variant="outline"
          disabled={blocked}
          onClick={() => {
            setEditing((v) => !v);
            setConfirmed(false);
          }}
        >
          {editing
            ? 'Close packing change'
            : 'Packing changed for this shipment'}
        </Button>
      ) : (
        <p>
          To change packing after assignment, ask Fleet to unassign/replan
          first. Current physical fit and accepted freight must not be silently
          changed.
        </p>
      )}
      {editing && (
        <ShipmentPackingChange
          plan={plan}
          cargo={cargo}
          businessId={businessId}
          blocked={blocked}
          onSave={onChangePacking}
        />
      )}
    </section>
  );
}
const declarationSchema = z.object({
  packageType: z.string().trim().min(2).max(60),
  unitsPerPack: z
    .string()
    .regex(/^(?:0|[1-9]\d*)(?:\.\d{1,4})?$/)
    .refine((v) => Number(v) > 0),
  lengthMm: z.number().int().min(1).max(20000),
  widthMm: z.number().int().min(1).max(20000),
  heightMm: z.number().int().min(1).max(20000),
  grossWeightGrams: z.number().int().min(1).max(100000000),
  stackable: z.boolean(),
});
function ShipmentPackingChange({
  plan,
  cargo,
  businessId,
  blocked,
  onSave,
}: {
  plan: Plan;
  cargo: SupplierConsignment;
  businessId: string;
  blocked: boolean;
  onSave: (input: unknown) => Promise<unknown>;
}) {
  const id = useId();
  const [draft, setDraft] = useState(() =>
    plan.lines.map((line) => ({
      packageType: line.packageType,
      unitsPerPack: line.unitsPerPack,
      lengthMm: String(line.lengthMm),
      widthMm: String(line.widthMm),
      heightMm: String(line.heightMm),
      grossWeightGrams: String(line.grossWeightGrams),
      stackable: line.stackable,
    })),
  );
  const [preview, setPreview] = useState<{
      scope: string;
      packages: number;
      weight: string;
      volume: string;
      floor: string;
    } | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [names, setNames] = useState<Record<number, string>>({}),
    [notice, setNotice] = useState('');
  const editLock = useRef(false);
  const scope = JSON.stringify(draft);
  const declarations = () =>
    draft.map((d) =>
      declarationSchema.parse({
        ...d,
        lengthMm: Number(d.lengthMm),
        widthMm: Number(d.widthMm),
        heightMm: Number(d.heightMm),
        grossWeightGrams: Number(d.grossWeightGrams),
      }),
    );
  return (
    <section
      aria-label="Shipment-only packing change"
      className="space-y-3 rounded border p-3"
    >
      <h5 className="font-semibold">
        Change package details for this shipment only
      </h5>
      <p>
        Commercial quantities, reusable profiles, listing defaults and other
        bookings stay unchanged. Review new server totals before saving.
        Existing accepted freight is not rewritten: Buyer must explicitly
        recalculate/review changed assumptions, and Fleet must replan
        assignments.
      </p>
      {draft.map((d, index) => (
        <fieldset
          key={index}
          disabled={busy || blocked}
          className="min-w-0 space-y-2 rounded border p-3"
        >
          <legend>
            {String(plan.lines[index].quantity)}{' '}
            {plan.lines[index].saleUnitCode} · profile v
            {plan.lines[index].profileVersion}
          </legend>
          {(
            [
              ['packageType', 'Package type'],
              ['unitsPerPack', 'Sale units per outer pack'],
              ['lengthMm', 'Length (mm)'],
              ['widthMm', 'Width (mm)'],
              ['heightMm', 'Height (mm)'],
              ['grossWeightGrams', 'Full-pack gross weight (g)'],
            ] as const
          ).map(([key, label]) => (
            <label
              className="block"
              key={key}
              htmlFor={`${id}-${index}-${key}`}
            >
              {label}
              <Input
                id={`${id}-${index}-${key}`}
                value={d[key]}
                maxLength={60}
                inputMode={key === 'packageType' ? 'text' : 'decimal'}
                onChange={(e) => {
                  setDraft((v) =>
                    v.map((x, i) =>
                      i === index ? { ...x, [key]: e.target.value } : x,
                    ),
                  );
                  setNotice('');
                }}
              />
            </label>
          ))}
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={d.stackable}
              onChange={(e) =>
                setDraft((v) =>
                  v.map((x, i) =>
                    i === index ? { ...x, stackable: e.target.checked } : x,
                  ),
                )
              }
            />
            Stackable as declared (Fleet still checks actual stack height and
            vehicle fit)
          </label>
          <label className="block" htmlFor={`${id}-${index}-name`}>
            Optional new reusable profile name
          </label>
          <Input
            id={`${id}-${index}-name`}
            value={names[index] ?? ''}
            maxLength={120}
            onChange={(e) =>
              setNames((v) => ({ ...v, [index]: e.target.value }))
            }
          />
          <Button
            className="h-auto max-w-full whitespace-normal"
            type="button"
            variant="outline"
            disabled={!names[index]?.trim() || busy || blocked}
            onClick={async () => {
              if (editLock.current || busy || blocked) return;
              editLock.current = true;
              setBusy(true);
              setError('');
              try {
                const declaration = declarations()[index];
                const result = await vtFetch<{
                  id: string;
                  seller_business_id: string;
                  name: string;
                  current_version: number;
                }>('/api/v1/packing/profiles', {
                  method: 'POST',
                  body: JSON.stringify({
                    sellerBusinessId: businessId,
                    saleUnitCode: plan.lines[index].saleUnitCode,
                    name: names[index].trim(),
                    declaration,
                  }),
                });
                if (
                  !result.data?.id ||
                  result.data.seller_business_id !== businessId
                )
                  throw Error(
                    'Reusable profile outcome is unconfirmed. Reload the library before creating another.',
                  );
                setNotice(
                  'A separate new reusable profile was created. No listing was linked and no shipment declaration was saved by this action.',
                );
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : 'Profile creation unconfirmed. Refresh library before retrying.',
                );
              } finally {
                editLock.current = false;
                setBusy(false);
              }
            }}
          >
            Create separate reusable profile
          </Button>
        </fieldset>
      ))}
      <Button
        className="h-auto max-w-full whitespace-normal"
        type="button"
        variant="outline"
        disabled={busy || blocked}
        onClick={async () => {
          if (editLock.current || busy || blocked) return;
          editLock.current = true;
          setBusy(true);
          setError('');
          try {
            const lines = declarations().map((d, i) => ({
              ...d,
              quantity: String(plan.lines[i].quantity),
            }));
            const result = await vtFetch<{
              packageCount: number;
              grossWeightKgUpperBound: string;
              volumeM3: string;
              nonStackableFloorM2: string;
            }>('/api/v1/packing/plan-preview', {
              method: 'POST',
              body: JSON.stringify({ sellerBusinessId: businessId, lines }),
            });
            const p = result.data;
            if (
              !p ||
              !Number.isInteger(p.packageCount) ||
              !Number.isFinite(Number(p.volumeM3)) ||
              !Number.isFinite(Number(p.grossWeightKgUpperBound))
            )
              throw Error('Server packing preview could not be confirmed.');
            setPreview({
              scope,
              packages: p.packageCount,
              weight: p.grossWeightKgUpperBound,
              volume: p.volumeM3,
              floor: p.nonStackableFloorM2,
            });
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : 'Correct the package fields and retry.',
            );
          } finally {
            editLock.current = false;
            setBusy(false);
          }
        }}
      >
        Recalculate shipment packing
      </Button>
      {preview?.scope === scope && (
        <p role="status">
          Server preview: {preview.packages} packages (was {plan.package_count}
          ); {preview.weight} kg allowance (was{' '}
          {plan.gross_weight_kg_upper_bound}); {preview.volume} m³ (was{' '}
          {plan.volume_m3}); {preview.floor} m² non-stackable floor. Fleet must
          check actual fit and Buyer must review changed freight assumptions.
        </p>
      )}
      <Button
        className="h-auto max-w-full whitespace-normal"
        type="button"
        disabled={busy || blocked || preview?.scope !== scope}
        onClick={() => {
          try {
            const values = declarations();
            void onSave({
              expectedConsignmentVersion: cargo.version,
              lines: plan.lines.map((line, i) => ({
                orderItemId: line.orderItemId,
                profileId: line.profileId,
                profileVersion: line.profileVersion,
                quantity: String(line.quantity),
                shipmentDeclaration: values[i],
              })),
            });
          } catch {
            setError('Correct the package declaration before saving.');
          }
        }}
      >
        Save shipment-only packing change
      </Button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
