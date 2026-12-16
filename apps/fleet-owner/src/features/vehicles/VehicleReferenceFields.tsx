'use client';
import { useVehicleMessages } from '@/i18n/vehicles';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  FleetVehicleCategoryReference,
  FleetVehicleModelReference,
} from '@vt/api-contract';
import type { VehicleBodyCode, VehicleFuelType } from '@/models/vehicle';
import { httpClient } from '@/api/client/httpClient';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export const BODY_CODES: VehicleBodyCode[] = [
  'CLOSED_CONTAINER',
  'OPEN_BODY',
  'HIGH_SIDE',
  'FLATBED',
  'REFRIGERATED',
  'TARPAULIN',
  'TANKER',
  'TIPPER',
  'CAR_CARRIER',
  'LOW_BED',
  'LIVESTOCK',
  'THREE_WHEELER',
  'TWO_WHEELER',
  'HAND_CART',
  'CYCLE_RICKSHAW',
  'CONTAINER',
  'OPEN_TRAILER',
];
export const FUEL_CODES: VehicleFuelType[] = [
  'DIESEL',
  'CNG',
  'PETROL',
  'ELECTRIC',
  'HYBRID',
  'MANUAL',
  'OTHER',
];
function useReferences() {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  return useQuery({
    queryKey: ['fleet', 'vehicle-reference', userId, businessId],
    queryFn: async () => {
      const [categories, models] = await Promise.all([
        httpClient.get<readonly FleetVehicleCategoryReference[]>(
          '/api/v1/reference/vehicle-categories',
        ),
        httpClient.get<readonly FleetVehicleModelReference[]>(
          '/api/v1/reference/vehicle-models',
        ),
      ]);
      if (!Array.isArray(categories) || !Array.isArray(models))
        throw new Error('Vehicle reference list unavailable.');
      return { categories, models };
    },
    enabled: Boolean(userId && businessId),
    retry: false,
    staleTime: 300000,
  });
}
export function VehicleReferenceFields({
  prefix,
  modelId,
  onModelChange,
  bodyCode,
  onBodyChange,
  fuel,
  onFuelChange,
}: {
  prefix: string;
  modelId?: string | null;
  onModelChange: (id: string | null, label: string) => void;
  bodyCode?: VehicleBodyCode | null;
  onBodyChange: (value: VehicleBodyCode | null) => void;
  fuel?: VehicleFuelType | null;
  onFuelChange: (value: VehicleFuelType | null) => void;
}) {
  const vt = useWorkflowMessages();
  const workflowText = useWorkflowPresentation();

  const { t } = useVehicleMessages();
  const query = useReferences();
  const [category, setCategory] = useState<string | null>(null),
    [manufacturer, setManufacturer] = useState<string | null>(null);
  const models = query.data?.models || [],
    selected = models.find((m) => m.id === modelId);
  const selectedCategory = category ?? selected?.category_code ?? '';
  const selectedMaker = manufacturer ?? selected?.manufacturer ?? '';
  const choices = models.filter(
    (m) =>
      (!selectedCategory || m.category_code === selectedCategory) &&
      (!selectedMaker || m.manufacturer === selectedMaker),
  );
  const manufacturers = [
    ...new Set(
      models
        .filter(
          (m) => !selectedCategory || m.category_code === selectedCategory,
        )
        .map((m) => m.manufacturer),
    ),
  ];
  const selectClass =
    'min-h-11 w-full rounded-lg border border-line bg-white px-3';
  return (
    <fieldset className="col-span-full grid gap-3 sm:grid-cols-3">
      <legend className="font-bold">{vt('m7899467a1a19')}</legend>
      <p className="rounded-lg bg-sand-canvas p-3 text-sm sm:col-span-3">
        {t('referenceHelp')}
      </p>
      {query.isPending && query.isFetching && (
        <p role="status">{vt('m4d0347cb32f6')}</p>
      )}
      {query.isError && (
        <p role="alert">
          {vt('m57a5cff7d2e7')}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            {vt('m921ff73885fa')}
          </button>
          .
        </p>
      )}
      <label>
        {vt('m5e69186429a4')}
        <select
          aria-label={vt('m5e69186429a4')}
          data-testid={`${prefix}-vehicle-category`}
          className={selectClass}
          value={selectedCategory}
          onChange={(e) => {
            setCategory(e.target.value);
            setManufacturer('');
            onModelChange(null, 'Custom / other');
          }}
        >
          <option value="">{vt('mf0d3867912c0')}</option>
          {query.data?.categories.map((c) => (
            <option key={c.id} value={c.code}>
              {workflowText(c.name)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {vt('m1af384c577f2')}
        <select
          className={selectClass}
          value={selectedMaker}
          onChange={(e) => {
            setManufacturer(e.target.value);
            onModelChange(null, 'Custom / other');
          }}
        >
          <option value="">{vt('mfb5f3fc30298')}</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label>
        {vt('m732dcc09fe9d')}
        <select
          className={selectClass}
          value={modelId || ''}
          onChange={(e) => {
            const m = models.find((row) => row.id === e.target.value);
            onModelChange(
              m?.id || null,
              m ? `${m.manufacturer} ${m.model_name}` : 'Custom / other',
            );
          }}
        >
          <option value="">{vt('mecc1a92349a5')}</option>
          {modelId && !selected && (
            <option value={modelId}>{vt('m7a144adecd59')}</option>
          )}
          {choices.map((m) => (
            <option key={m.id} value={m.id}>
              {m.model_name}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <div className="space-y-1 sm:col-span-3">
          <p>
            {selected.manufacturer} · {selected.model_name} ·{' '}
            {workflowText(selected.category_name)}
          </p>
          <p>
            {vt('mba223789198a')}{' '}
            {selected.indicative_payload_text || vt('md83b9ff3c07a')} ·{' '}
            {selected.weight_class_text || ''}
          </p>
          <p>
            {vt('mee93921c0c2b')}{' '}
            {selected.body_type_options.join(', ') || vt('md83b9ff3c07a')}{' '}
            {vt('m2b8c066fb83c')}{' '}
            {selected.fuel_options.join(', ') || vt('md83b9ff3c07a')}
          </p>
          <p>{selected.typical_use}</p>
          <p>
            {vt('m069dc8488c1b')}
            {selected.source}
            {vt('m921044085b83')}
          </p>
        </div>
      )}
      <label>
        {vt('m37f5d0bfc77a')}
        <select
          className={selectClass}
          value={bodyCode || ''}
          onChange={(e) =>
            onBodyChange((e.target.value as VehicleBodyCode) || null)
          }
        >
          <option value="">{vt('maeb89b4e571a')}</option>
          {BODY_CODES.map((code) => (
            <option key={code} value={code}>
              {workflowText(code.replace(/_/g, ' '))}
            </option>
          ))}
        </select>
      </label>
      <label>
        {vt('m3a3bcc8a28ac')}
        <select
          className={selectClass}
          value={fuel || ''}
          onChange={(e) =>
            onFuelChange((e.target.value as VehicleFuelType) || null)
          }
        >
          <option value="">{vt('mdc12bec5d71f')}</option>
          {FUEL_CODES.map((code) => (
            <option key={code} value={code}>
              {workflowText(
                code === 'CNG' ? code : code[0] + code.slice(1).toLowerCase(),
              )}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}
export function VehicleReferenceSummary({
  modelId,
}: {
  modelId?: string | null;
}) {
  return modelId ? <ReferenceSummary modelId={modelId} /> : null;
}
function ReferenceSummary({ modelId }: { modelId: string }) {
  const vt = useWorkflowMessages();

  const query = useReferences();
  if (!modelId) return null;
  const model = query.data?.models.find((m) => m.id === modelId);
  return (
    <p className="text-xs text-ink-muted">
      {model
        ? `${model.manufacturer} · ${model.model_name}`
        : vt('mb5d123a380ce')}
    </p>
  );
}
