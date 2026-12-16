'use client';
import { useId, useRef, useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ActionHelp } from '@/components/action-help';
import type { SupplierConsignment } from '@/types/order';
import { useSavedPacking, savedPlanSchema } from './consignment-packing';
import { vtFetch } from '@/lib/api-client';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
    return <p role="status">{vt('m7e82f78e7611')}</p>;
  if (query.isError || !query.data)
    return (
      <div role="alert">
        {vt('m7a6838073648')} {workflowError(query.error)}
        <Button variant="outline" onClick={() => void query.refetch()}>
          {vt('mec26eab28130')}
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
      aria-label={vt('m581ec9a31244')}
      className="space-y-3 rounded border p-3"
    >
      {showSummary && (
        <>
          <h4 className="font-semibold">{vt('m383d47847e22')}</h4>
          <p>
            {vt('md1f1fe6d0c3b')} {plan.version}: {plan.package_count}{' '}
            {vt('m1e91f121ddc0')} {plan.gross_weight_kg_upper_bound}{' '}
            {vt('mde9559c9ec99')} {plan.volume_m3} {vt('m804eb6a38184')}
          </p>
          {plan.lines.map((line, i) => (
            <p key={i}>
              {cargo.items.find((item) => item.id === line.orderItemId)
                ?.productTitle ?? vt('m8727bb1d1aa5')}
              : {String(line.quantity)} {line.saleUnitCode}
              {vt('m19dcbc690d10')} {line.profileId.slice(0, 8)} v
              {line.profileVersion}
              {line.source === 'SHIPMENT_SPECIFIC' ? vt('m083756f1181e') : ''}.
            </p>
          ))}
          <p>
            {plan.has_partial_pack ? vt('m022323fd8d6c') : vt('m2f4294515db7')}{' '}
            {vt('m36361a3e2b2a')}
          </p>
        </>
      )}
      <label className="block" htmlFor={`${id}-body`}>
        {vt('m85d19914b492')}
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
          {workflowText(label)}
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
            <option value="">{vt('m7857cb0bfb1d')}</option>
            <option value="no">{vt('m1ea442a134b2')}</option>
            <option value="yes">{vt('m85a39ab345d6')}</option>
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
        {vt('m0a54461d29e4')}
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
        {vt('m552e12874296')}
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
          {editing ? vt('md6741520f50d') : vt('m2edb6f2ff6a0')}
        </Button>
      ) : (
        <p>{vt('md0b609cb8e52')}</p>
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
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
      aria-label={vt('mb6687d5df7c6')}
      className="space-y-3 rounded border p-3"
    >
      <h5 className="font-semibold">{vt('mb0167e5ec2b5')}</h5>
      <p>{vt('m1ec236d034d9')}</p>
      {draft.map((d, index) => (
        <fieldset
          key={index}
          disabled={busy || blocked}
          className="min-w-0 space-y-2 rounded border p-3"
        >
          <legend>
            {String(plan.lines[index].quantity)}{' '}
            {plan.lines[index].saleUnitCode} {vt('m346558217f6d')}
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
              {workflowText(label)}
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
            {vt('mfe44ca8104c3')}
          </label>
          <label className="block" htmlFor={`${id}-${index}-name`}>
            {vt('mf7228d244e38')}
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
            {vt('m1fe317962def')}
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
        {vt('mcdb5951a792e')}
      </Button>
      {preview?.scope === scope && (
        <p role="status">
          {vt('m8d05308e457f')} {preview.packages} {vt('mf5d3f024dc19')}{' '}
          {plan.package_count}
          ); {preview.weight} {vt('m0c936a3acc04')}{' '}
          {plan.gross_weight_kg_upper_bound}); {preview.volume}{' '}
          {vt('mf3543fc118fc')} {plan.volume_m3}); {preview.floor}{' '}
          {vt('m8816bee19400')}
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
        {vt('mb090f805d33d')}
      </Button>
      {error && <p role="alert">{workflowError(error)}</p>}
      {notice && <p role="status">{workflowText(notice)}</p>}
    </section>
  );
}
