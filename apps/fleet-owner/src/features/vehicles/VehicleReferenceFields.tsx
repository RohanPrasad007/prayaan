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
    <fieldset className="grid gap-3 sm:col-span-2 sm:grid-cols-3 md:col-span-3">
      <legend className="font-bold">
        Vehicle reference and confirmed specifications
      </legend>
      {query.isPending && query.isFetching && (
        <p role="status">Loading vehicle catalogue…</p>
      )}
      {query.isError && (
        <p role="alert">
          Catalogue unavailable. You can register custom specifications or{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            retry catalogue
          </button>
          .
        </p>
      )}
      <label>
        Vehicle Category
        <select
          aria-label="Vehicle Category"
          data-testid={`${prefix}-vehicle-category`}
          className={selectClass}
          value={selectedCategory}
          onChange={(e) => {
            setCategory(e.target.value);
            setManufacturer('');
            onModelChange(null, 'Custom / other');
          }}
        >
          <option value="">Custom / other or all categories</option>
          {query.data?.categories.map((c) => (
            <option key={c.id} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Manufacturer
        <select
          className={selectClass}
          value={selectedMaker}
          onChange={(e) => {
            setManufacturer(e.target.value);
            onModelChange(null, 'Custom / other');
          }}
        >
          <option value="">All manufacturers / custom</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label>
        Reference Model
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
          <option value="">Custom / not listed</option>
          {modelId && !selected && (
            <option value={modelId}>
              Existing reference (currently unavailable)
            </option>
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
            {selected.category_name}
          </p>
          <p>
            Indicative payload / GVW:{' '}
            {selected.indicative_payload_text || 'Not provided'} ·{' '}
            {selected.weight_class_text || ''}
          </p>
          <p>
            Suggested body:{' '}
            {selected.body_type_options.join(', ') || 'Not provided'} · Fuel:{' '}
            {selected.fuel_options.join(', ') || 'Not provided'}
          </p>
          <p>{selected.typical_use}</p>
          <p>
            Reference only ({selected.source}). Enter the actual registered
            payload and usable volume below. These ranges do not verify cargo
            fit or capacity.
          </p>
        </div>
      )}
      <label>
        Confirmed Body Code
        <select
          className={selectClass}
          value={bodyCode || ''}
          onChange={(e) =>
            onBodyChange((e.target.value as VehicleBodyCode) || null)
          }
        >
          <option value="">Legacy / custom body description</option>
          {BODY_CODES.map((code) => (
            <option key={code} value={code}>
              {code.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Propulsion / Fuel
        <select
          className={selectClass}
          value={fuel || ''}
          onChange={(e) =>
            onFuelChange((e.target.value as VehicleFuelType) || null)
          }
        >
          <option value="">Not specified</option>
          {FUEL_CODES.map((code) => (
            <option key={code} value={code}>
              {code[0] + code.slice(1).toLowerCase()}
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
  const query = useReferences();
  if (!modelId) return null;
  const model = query.data?.models.find((m) => m.id === modelId);
  return (
    <p className="text-xs text-ink-muted">
      {model
        ? `${model.manufacturer} · ${model.model_name}`
        : 'Vehicle reference unavailable; use declared registered capacity.'}
    </p>
  );
}
