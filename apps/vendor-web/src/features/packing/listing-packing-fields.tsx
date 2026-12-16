'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type {
  CreateVendorPackingProfile,
  VendorLotPackingSelection,
  VendorPackingProfile,
  VendorLotPackingProfile,
} from '@vt/api-contract';
import { vtFetch } from '@/lib/api-client';
import { useListingEditorState } from '@/features/listings/components/listing-editor-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@vt/ui/components/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/i18n/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

const positiveDecimal = z
  .string()
  .regex(
    /^\d+(?:\.\d{1,6})?$/,
    'Enter a positive decimal with at most six decimal places.',
  )
  .refine((v) => Number(v) > 0, 'Must be greater than zero.');
const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  packageType: z.string().trim().min(2).max(60),
  unitsPerPack: positiveDecimal.refine(
    (v) => /^\d+(?:\.\d{1,4})?$/.test(v),
    'Use at most four decimal places for sale units.',
  ),
  length: positiveDecimal,
  width: positiveDecimal,
  height: positiveDecimal,
  dimensionUnit: z.enum(['mm', 'cm', 'm']),
  grossWeight: positiveDecimal,
  weightUnit: z.enum(['g', 'kg']),
  stackable: z.boolean(),
  maxStackHeight: z
    .string()
    .refine(
      (v) => !v || positiveDecimal.safeParse(v).success,
      'Enter a positive stack height or leave blank.',
    ),
});
type ProfileValues = z.infer<typeof profileSchema>;
const profileDefaults: ProfileValues = {
  name: '',
  packageType: '',
  unitsPerPack: '',
  length: '',
  width: '',
  height: '',
  dimensionUnit: 'cm',
  grossWeight: '',
  weightUnit: 'kg',
  stackable: false,
  maxStackHeight: '',
};
export const packingLibraryKey = (businessId: string) =>
  ['seller-packing-library', businessId] as const;

// Display only, but quantity/pack ceiling must not add a pack through float error.
function fullPackCount(quantity: string, units: string): number | null {
  const scaled = (value: string) => {
    if (value.length > 23 || !/^\d+(?:\.\d{1,4})?$/.test(value)) return null;
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
  };
  const q = scaled(quantity),
    u = scaled(units);
  if (!q || !u || q > 10_000_000_000_000n) return null;
  const count = (q + u - 1n) / u;
  return count <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(count) : null;
}

/** No nested form: these fields also live inside the listing creation form. */
export function ListingPackingFields({
  ...props
}: Parameters<typeof ScopedListingPackingFields>[0]) {
  return (
    <ScopedListingPackingFields
      key={`${props.businessId}:${props.unit}`}
      {...props}
    />
  );
}
function ScopedListingPackingFields({
  businessId,
  unit,
  value,
  onChange,
  onValidityChange,
  disabled = false,
  linkedProfiles = [],
}: {
  businessId: string;
  unit: string;
  value: readonly VendorLotPackingSelection[];
  onChange: (links: readonly VendorLotPackingSelection[]) => void;
  onValidityChange?: (valid: boolean) => void;
  disabled?: boolean;
  linkedProfiles?: readonly VendorLotPackingProfile[];
}) {
  const workflowLocale = useWorkflowLocale();

  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const id = useId(),
    client = useQueryClient(),
    lock = useRef(false),
    alive = useRef(true),
    editor = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [message, setMessage] = useState(''),
    [previewQuantity, setPreviewQuantity] = useState(''),
    [creating, setCreating] = useState(false),
    [editing, setEditing] = useState<VendorPackingProfile | null>(null),
    [archiving, setArchiving] = useState<VendorPackingProfile | null>(null);
  const query = useQuery({
    queryKey: packingLibraryKey(businessId),
    queryFn: async () =>
      (
        await vtFetch<readonly VendorPackingProfile[]>(
          '/api/v1/packing/profiles',
          { params: { businessId } },
        )
      ).data,
    enabled: Boolean(businessId && unit),
  });
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: profileDefaults,
  });
  useListingEditorState('Packing profile', form.formState.isDirty, creating);
  const profiles = (query.data ?? []).filter(
    (p) => p.sale_unit_code === unit && p.seller_business_id === businessId,
  );
  const stackable = useWatch({ control: form.control, name: 'stackable' });
  const measurements = useWatch({ control: form.control });
  const dimensionFactor =
    measurements.dimensionUnit === 'm'
      ? 1000
      : measurements.dimensionUnit === 'cm'
        ? 10
        : 1;
  const normalized = [
    measurements.length,
    measurements.width,
    measurements.height,
  ].map((v) => Number(v) * dimensionFactor);
  const volume = normalized.reduce((a, b) => a * b, 1) / 1e9;
  const suspicious = normalized.some((v) => v >= 3000);
  const defaultLink = value.find((v) => v.isDefault);
  const defaultCurrent = profiles.find(
    (p) =>
      p.id === defaultLink?.profileId &&
      p.current_version === defaultLink.profileVersion,
  );
  const defaultOld = linkedProfiles.find(
    (p) =>
      p.profileId === defaultLink?.profileId &&
      p.profileVersion === defaultLink.profileVersion,
  );
  const physical = defaultCurrent
    ? {
        units: Number(defaultCurrent.units_per_pack),
        length: Number(defaultCurrent.length_mm),
        width: Number(defaultCurrent.width_mm),
        height: Number(defaultCurrent.height_mm),
        grams: Number(defaultCurrent.gross_weight_grams),
      }
    : defaultOld?.declaration
      ? {
          units: Number(defaultOld.declaration.unitsPerPack),
          length: defaultOld.declaration.lengthMm,
          width: defaultOld.declaration.widthMm,
          height: defaultOld.declaration.heightMm,
          grams: defaultOld.declaration.grossWeightGrams,
        }
      : null;
  const previewPacks =
    physical &&
    Object.values(physical).every((v) => Number.isFinite(v) && v > 0)
      ? fullPackCount(
          previewQuantity,
          String(
            defaultCurrent?.units_per_pack ??
              defaultOld?.declaration.unitsPerPack ??
              '',
          ),
        )
      : null;
  const unavailable = value.some(
    (v) =>
      !profiles.some(
        (p) =>
          p.id === v.profileId &&
          (p.current_version === v.profileVersion ||
            linkedProfiles.some(
              (old) =>
                old.profileId === v.profileId &&
                old.profileVersion === v.profileVersion &&
                !old.archived &&
                old.saleUnitCode === unit,
            )),
      ),
  );
  const valid =
    !creating &&
    query.isSuccess &&
    !query.isFetching &&
    !unavailable &&
    value.length > 0 &&
    value.length <= 20 &&
    value.filter((v) => v.isDefault).length === 1;
  useEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);
  const busy = disabled || creating || !unit || !businessId;
  const staleEdit = Boolean(
    editing &&
    !profiles.some(
      (p) =>
        p.id === editing.id && p.current_version === editing.current_version,
    ),
  );
  const revise = (p: VendorPackingProfile) => {
    setEditing(p);
    setMessage('');
    form.reset({
      name: p.name,
      packageType: p.package_type ?? '',
      unitsPerPack: p.units_per_pack ?? '',
      length: p.length_mm == null ? '' : String(p.length_mm),
      width: p.width_mm == null ? '' : String(p.width_mm),
      height: p.height_mm == null ? '' : String(p.height_mm),
      grossWeight:
        p.gross_weight_grams == null ? '' : String(p.gross_weight_grams),
      dimensionUnit: 'mm',
      weightUnit: 'g',
      stackable: p.stackable === true,
      maxStackHeight:
        p.max_stack_height_mm == null ? '' : String(p.max_stack_height_mm),
    });
    if (editor.current) editor.current.open = true;
  };
  const toggle = (p: VendorPackingProfile, checked: boolean) => {
    const rest = value.filter((v) => v.profileId !== p.id);
    const next = checked
      ? [
          ...rest,
          {
            profileId: p.id,
            profileVersion: p.current_version,
            isDefault: value.length === 0,
          },
        ]
      : rest;
    if (next.length && !next.some((v) => v.isDefault))
      next[0] = { ...next[0], isDefault: true };
    onChange(next);
  };
  const create = async () => {
    await form.handleSubmit(async (input) => {
      if (lock.current || busy || staleEdit || !businessId || !unit) return;
      lock.current = true;
      setCreating(true);
      setMessage('');
      try {
        await client.cancelQueries({ queryKey: packingLibraryKey(businessId) });
        if (!alive.current) return;
        const body: CreateVendorPackingProfile = {
          sellerBusinessId: businessId,
          saleUnitCode: unit,
          name: input.name,
          declaration: {
            packageType: input.packageType,
            unitsPerPack: input.unitsPerPack,
            length: input.length,
            width: input.width,
            height: input.height,
            dimensionUnit: input.dimensionUnit,
            grossWeight: input.grossWeight,
            weightUnit: input.weightUnit,
            stackable: input.stackable,
            ...(input.maxStackHeight
              ? { maxStackHeight: input.maxStackHeight }
              : {}),
          },
        };
        const result = await vtFetch<
          Pick<
            VendorPackingProfile,
            | 'id'
            | 'seller_business_id'
            | 'sale_unit_code'
            | 'name'
            | 'current_version'
          >
        >(
          editing
            ? `/api/v1/packing/profiles/${editing.id}`
            : '/api/v1/packing/profiles',
          {
            method: editing ? 'PUT' : 'POST',
            body: JSON.stringify(
              editing
                ? {
                    expectedVersion: editing.current_version,
                    name: body.name,
                    declaration: body.declaration,
                  }
                : body,
            ),
          },
        );
        if (!alive.current) return;
        if (
          !result.data?.id ||
          result.data.seller_business_id !== businessId ||
          result.data.sale_unit_code !== unit ||
          !Number.isInteger(result.data.current_version) ||
          result.data.current_version < 1 ||
          (editing &&
            (result.data.id !== editing.id ||
              result.data.current_version !== editing.current_version + 1))
        )
          throw Error(
            'Profile response could not be confirmed. Refresh the library before retrying.',
          );
        const p: VendorPackingProfile = {
          ...result.data,
          package_type: input.packageType,
          units_per_pack: input.unitsPerPack,
        };
        client.setQueryData<readonly VendorPackingProfile[]>(
          packingLibraryKey(businessId),
          (old) => [p, ...(old ?? []).filter((v) => v.id !== p.id)],
        );
        if (!editing)
          onChange([
            ...value,
            {
              profileId: p.id,
              profileVersion: p.current_version,
              isDefault: value.length === 0,
            },
          ]);
        form.reset(profileDefaults);
        setEditing(null);
        setMessage(
          editing
            ? `New profile version saved in your library. This listing still uses its linked version. Choose “Use version ${p.current_version} for this listing”, review the dimensions and save listing packing to apply it. Booked snapshots remain unchanged.`
            : 'Profile saved to your business library and selected. Save the listing to attach it.',
        );
        void client.invalidateQueries({
          queryKey: packingLibraryKey(businessId),
        });
      } catch (error) {
        if (!alive.current) return;
        setMessage(
          error instanceof Error
            ? error.message
            : 'Profile could not be created. Refresh your library before retrying.',
        );
      } finally {
        lock.current = false;
        if (alive.current) setCreating(false);
      }
    })();
  };
  return (
    <FieldSet className="w-full min-w-0 shrink-0" disabled={busy}>
      <FieldLegend>{vt('me5b806254d93')}</FieldLegend>
      <FieldDescription>
        {vt('m453c647a2c81')} {unit || vt('m507e47e53c58')}{' '}
        {vt('md85bb4b7a00f')}
      </FieldDescription>
      {!unit && <p role="status">{vt('m9c83e50f9f6a')}</p>}
      {query.isLoading && <p role="status">{vt('m5364a3e12bc2')}</p>}
      {query.isError && (
        <p role="alert">
          {vt('m0bfe5cd067d1')} {workflowError(query.error.message)}
        </p>
      )}
      {unavailable && <p role="alert">{vt('md06a6a8e3a57')}</p>}
      <Button
        type="button"
        variant="outline"
        disabled={creating || !businessId || !unit}
        onClick={() => void query.refetch()}
      >
        {vt('m05e4d436de38')}
      </Button>
      {/* These fields use vertical layout, not container queries. Avoid size
          containment dropping child layout boxes inside the listing dialog. */}
      <FieldGroup className="[container-type:normal] shrink-0">
        {profiles.map((p) => {
          const selected = value.find((v) => v.profileId === p.id);
          const linked = linkedProfiles.find(
            (v) =>
              v.profileId === p.id &&
              v.profileVersion === selected?.profileVersion,
          );
          return (
            <Field key={p.id}>
              <div className="flex items-center gap-3">
                <Checkbox
                  id={`${id}-${p.id}`}
                  checked={value.some((v) => v.profileId === p.id)}
                  disabled={
                    busy ||
                    (value.length >= 20 &&
                      !value.some((v) => v.profileId === p.id))
                  }
                  onCheckedChange={(checked) => toggle(p, checked === true)}
                />
                <FieldLabel htmlFor={`${id}-${p.id}`}>
                  {p.name} {vt('m01ed56b70902')} {p.current_version} ·{' '}
                  {p.units_per_pack} {unit}
                  /pack
                </FieldLabel>
              </div>
              <p>
                {vt('md62beb4cf8af')} {p.current_version}:{' '}
                {String(p.length_mm ?? vt('mb23a6a8439c0'))} ×{' '}
                {String(p.width_mm ?? vt('mb23a6a8439c0'))} ×{' '}
                {String(p.height_mm ?? vt('mb23a6a8439c0'))}{' '}
                {vt('medbf5a92da32')}{' '}
                {String(p.gross_weight_grams ?? vt('mb23a6a8439c0'))}{' '}
                {vt('m81b0032aaf70')}
                {selected &&
                  vt('mf1159a78adc7', {
                    v0: selected.profileVersion,
                    v1: selected.isDefault ? vt('m12fd6081e435') : '',
                  })}
              </p>
              {linked?.declaration && (
                <p>
                  {vt('m775a88eaec43')} {linked.declaration.unitsPerPack}{' '}
                  {linked.saleUnitCode}
                  {vt('m744c2b63f88b')} {linked.declaration.lengthMm} ×{' '}
                  {linked.declaration.widthMm} × {linked.declaration.heightMm}{' '}
                  {vt('medbf5a92da32')} {linked.declaration.grossWeightGrams}{' '}
                  {vt('m2c9b39b25ab2')}
                </p>
              )}
              {selected && selected.profileVersion !== p.current_version && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || query.isFetching}
                  onClick={() => {
                    onChange(
                      value.map((v) =>
                        v.profileId === p.id
                          ? { ...v, profileVersion: p.current_version }
                          : v,
                      ),
                    );
                    setMessage(
                      `Version ${p.current_version} selected for this listing; review its physical declaration, then save listing packing to apply. Other listings and booked snapshots are unchanged.`,
                    );
                  }}
                >
                  {vt('m686673484fee')} {p.current_version}{' '}
                  {vt('me0759ce9481e')}
                </Button>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => revise(p)}
                >
                  {vt('mf1323f09f63c')} {p.name}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setArchiving(p);
                    setMessage('');
                  }}
                >
                  {vt('m66f4804ee23d')} {p.name}
                </Button>
              </div>
            </Field>
          );
        })}
        {value
          .filter((v) => !profiles.some((p) => p.id === v.profileId))
          .map((v) => (
            <Button
              key={v.profileId}
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                onChange(value.filter((p) => p.profileId !== v.profileId))
              }
            >
              {vt('m48de22893b8b')} {v.profileId}
            </Button>
          ))}
        <Field>
          <FieldLabel htmlFor={`${id}-default`}>
            {vt('m190c71c303aa')}
          </FieldLabel>
          <NativeSelect
            id={`${id}-default`}
            disabled={busy}
            value={value.find((p) => p.isDefault)?.profileId ?? ''}
            onChange={(e) =>
              onChange(
                value.map((v) => ({
                  ...v,
                  isDefault: v.profileId === e.target.value,
                })),
              )
            }
          >
            <NativeSelectOption value="">
              {vt('m65ec067b6553')}
            </NativeSelectOption>
            {value.map((v) => (
              <NativeSelectOption key={v.profileId} value={v.profileId}>
                {profiles.find((p) => p.id === v.profileId)?.name ??
                  vt('m4b6c12e9dd3c')}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      </FieldGroup>
      <Field>
        <FieldLabel htmlFor={`${id}-preview-quantity`}>
          {vt('mce2af688732a')}
          {unit})
        </FieldLabel>
        <Input
          id={`${id}-preview-quantity`}
          inputMode="decimal"
          value={previewQuantity}
          onChange={(event) => setPreviewQuantity(event.target.value)}
          disabled={busy}
        />
        <FieldDescription>{vt('m8b4af4b16aa6')}</FieldDescription>
        {previewPacks !== null && physical && (
          <p role="status">
            {vt('mdd167905de0d')} {defaultLink?.profileVersion}:{' '}
            {previewPacks.toLocaleString(workflowLocale)} {vt('m1d912a79ec92')}{' '}
            {(
              (previewPacks *
                physical.length *
                physical.width *
                physical.height) /
              1e9
            ).toLocaleString(workflowLocale, { maximumFractionDigits: 4 })}{' '}
            m³ ·{' '}
            {((previewPacks * physical.grams) / 1000).toLocaleString(
              workflowLocale,
              {
                maximumFractionDigits: 3,
              },
            )}{' '}
            {vt('m51cf37186518')} {physical.units} {unit}/pack.
          </p>
        )}
      </Field>
      {archiving && (
        <div
          role="group"
          aria-label={vt('me2f9a4329b60')}
          className="rounded border p-3"
        >
          <p>
            {vt('m66f4804ee23d')} {archiving.name}
            {vt('m046ca62c0646')}
          </p>
          <Button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (lock.current) return;
              lock.current = true;
              setCreating(true);
              setMessage('');
              try {
                await vtFetch(`/api/v1/packing/profiles/${archiving.id}`, {
                  method: 'DELETE',
                });
                if (!alive.current) return;
                client.setQueryData<readonly VendorPackingProfile[]>(
                  packingLibraryKey(businessId),
                  (old) => (old ?? []).filter((p) => p.id !== archiving.id),
                );
                setArchiving(null);
                if (editing?.id === archiving.id) {
                  setEditing(null);
                  form.reset(profileDefaults);
                }
                setMessage(
                  'Profile archived. Remove unavailable listing links and choose a current default before saving. Booked packing snapshots are unchanged.',
                );
                void client.invalidateQueries({
                  queryKey: packingLibraryKey(businessId),
                });
              } catch (error) {
                if (alive.current)
                  setMessage(
                    error instanceof Error
                      ? error.message
                      : 'Archive could not be confirmed. Refresh before retrying.',
                  );
              } finally {
                lock.current = false;
                if (alive.current) setCreating(false);
              }
            }}
          >
            {vt('m23c1f4d4de19')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => setArchiving(null)}
          >
            {vt('m71d23ee4f079')}
          </Button>
        </div>
      )}
      <details
        ref={editor}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
            e.preventDefault();
            void create();
          }
        }}
      >
        <summary>
          {editing
            ? vt('mf5b6ae268f03', {
                v0: editing.name,
                v1: editing.current_version,
              })
            : vt('m8a8b7e47c835')}
        </summary>
        {editing && (
          <p>
            {vt('ma1c3b985e8c5')} {unit} {vt('m6fd3c859b09a')}
          </p>
        )}
        <p>
          {vt('m8a0fdc5434e0')} {unit || vt('md291c99d79f6')}
          {vt('m8b52d42010b9')} {unit || vt('mca4994af0bf9')}{' '}
          {vt('me28772050f19')}
        </p>
        {staleEdit && <p role="alert">{vt('mb63ce4b4175e')}</p>}
        <FieldGroup className="[container-type:normal] py-3">
          {(
            [
              ['name', 'Profile name'],
              ['packageType', 'Outer package type'],
              ['unitsPerPack', `Sale units per pack (${unit})`],
              ['length', 'Outer length'],
              ['width', 'Outer width'],
              ['height', 'Outer height'],
              ['grossWeight', 'Gross weight per full pack'],
            ] as const
          ).map(([name, label]) => (
            <Field
              key={name}
              data-invalid={Boolean(form.formState.errors[name])}
            >
              <FieldLabel htmlFor={`${id}-${name}`}>
                {workflowText(label)}
              </FieldLabel>
              <Input
                id={`${id}-${name}`}
                disabled={busy}
                {...form.register(name)}
                aria-invalid={Boolean(form.formState.errors[name])}
                inputMode={
                  name === 'name' || name === 'packageType' ? 'text' : 'decimal'
                }
              />
              {(['length', 'width', 'height'] as readonly string[]).includes(
                name,
              ) && (
                <FieldDescription>
                  {vt('mdc8659db6d41')} {measurements.dimensionUnit}
                  {vt('m512948c5417a')}
                </FieldDescription>
              )}
              {name === 'grossWeight' && (
                <FieldDescription>
                  {vt('mdc8659db6d41')} {measurements.weightUnit}
                  {vt('m38d37223945d')}
                </FieldDescription>
              )}
              {form.formState.errors[name] && (
                <FieldError>{form.formState.errors[name]?.message}</FieldError>
              )}
            </Field>
          ))}
          <Field>
            <FieldLabel htmlFor={`${id}-dimensions`}>
              {vt('maff9adbb8849')}
            </FieldLabel>
            <NativeSelect
              id={`${id}-dimensions`}
              disabled={busy}
              {...form.register('dimensionUnit')}
            >
              {['mm', 'cm', 'm'].map((u) => (
                <NativeSelectOption key={u} value={u}>
                  {u}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          {normalized.every((v) => Number.isFinite(v) && v > 0) && (
            <p role="status">
              {vt('mb23f307d7cfe')} {normalized.join(' × ')}{' '}
              {vt('m5af70fcc6a56')}
              {normalized.map((v) => v / 10).join(' × ')} {vt('mc09bfc3a309e')}{' '}
              {volume.toLocaleString(workflowLocale, {
                maximumFractionDigits: 6,
              })}{' '}
              {vt('m216158118088')}{' '}
              {measurements.unitsPerPack || vt('mb23a6a8439c0')} {unit}
              /pack.
            </p>
          )}
          {suspicious && <p role="alert">{vt('mf9d630b654dc')}</p>}
          <Field>
            <FieldLabel htmlFor={`${id}-weight-unit`}>
              {vt('md9f321f3b33b')}
            </FieldLabel>
            <NativeSelect
              id={`${id}-weight-unit`}
              disabled={busy}
              {...form.register('weightUnit')}
            >
              {['g', 'kg'].map((u) => (
                <NativeSelectOption key={u} value={u}>
                  {u}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field orientation="horizontal">
            <Checkbox
              id={`${id}-stackable`}
              disabled={busy}
              checked={stackable}
              onCheckedChange={(v) => form.setValue('stackable', v === true)}
            />
            <FieldLabel htmlFor={`${id}-stackable`}>
              {vt('md1d7fca021bb')}
            </FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-max-stack`}>
              {vt('m285a5a7c3d17')}
            </FieldLabel>
            <Input
              id={`${id}-max-stack`}
              disabled={busy}
              inputMode="decimal"
              {...form.register('maxStackHeight')}
              aria-invalid={Boolean(form.formState.errors.maxStackHeight)}
            />
            {form.formState.errors.maxStackHeight && (
              <FieldError>
                {form.formState.errors.maxStackHeight.message}
              </FieldError>
            )}
          </Field>
          <Button
            type="button"
            disabled={busy || staleEdit || (!editing && value.length >= 20)}
            onClick={() => void create()}
          >
            {creating
              ? vt('md2f3fb4c0975')
              : editing
                ? vt('mf8e72704d0ba')
                : vt('m6ac27562cab7')}
          </Button>
          {editing && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setEditing(null);
                form.reset(profileDefaults);
                setMessage('');
              }}
            >
              {vt('m26021235812e')}
            </Button>
          )}
        </FieldGroup>
      </details>
      {message && <p role="status">{workflowText(message)}</p>}
    </FieldSet>
  );
}
