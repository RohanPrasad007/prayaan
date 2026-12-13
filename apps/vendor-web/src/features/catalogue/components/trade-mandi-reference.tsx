'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';
import { toBackendUnit } from '@/lib/unit-adapter';
import { catalogueApiService } from '@/services/api/catalogue-api.service';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@vt/ui/components/native-select';
import { OfficialMandiReference } from './official-mandi-reference';
type Props = {
  contextId: string;
  lotId?: string;
  commodityId?: string;
  defaultState?: string;
  unit: string;
};
export function TradeMandiReference(props: Props) {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  return (
    <ScopedReference
      key={`${viewer}:${activeBusinessId}:${props.contextId}:${props.lotId ?? ''}:${props.unit}`}
      {...props}
      viewer={viewer}
      businessId={activeBusinessId ?? ''}
    />
  );
}
const commodityRows = z.array(
  z.object({ id: z.uuid(), name: z.string(), category_name: z.string() }),
);
function ScopedReference({
  viewer,
  businessId,
  ...props
}: Props & { viewer: string; businessId: string }) {
  const id = useId(),
    [chosenCommodity, setChosenCommodity] = useState(''),
    [stateDraft, setStateDraft] = useState<string | null>(null),
    [applied, setApplied] = useState<{
      commodityId: string;
      state: string;
    } | null>(null);
  const allowed = Boolean(viewer && businessId);
  const lot = useQuery({
    queryKey: ['trade-mandi-lot', viewer, businessId, props.lotId],
    queryFn: () => catalogueApiService.getProductById(props.lotId!),
    enabled: allowed && Boolean(props.lotId && !props.commodityId),
    retry: false,
  });
  const choices = useQuery({
    queryKey: ['trade-mandi-commodities', viewer, businessId],
    queryFn: async () => {
      const res = await vtFetch('/api/v1/reference/commodities', {
        cache: 'no-store',
      });
      const parsed = commodityRows.safeParse(res.data);
      if (!parsed.success)
        throw Error('Canonical commodity choices are unavailable.');
      return parsed.data;
    },
    enabled: allowed && !props.lotId && !props.commodityId,
    retry: false,
    staleTime: 300000,
  });
  const commodityId =
    props.commodityId ?? lot.data?.commodityId ?? chosenCommodity;
  const state = stateDraft ?? props.defaultState ?? lot.data?.originState ?? '';
  let massUnit = false;
  try {
    massUnit = ['KG', 'QUINTAL', 'MT', 'TONNE'].includes(
      toBackendUnit(props.unit),
    );
  } catch {
    /* Not a wholesale mass unit. */
  }
  return (
    <section
      aria-label="Trade mandi comparison"
      className="flex flex-col gap-3 rounded border p-3 text-sm"
    >
      <h3 className="font-semibold">
        Government mandi reference — comparison only
      </h3>
      <p>
        This does not change the RFQ, quoted offer, agreed price or quantity.
        Reference market state is separate from the delivery destination. A
        matching name alone never selects a commodity.
      </p>
      {!allowed ? (
        <p>Sign in and select a business to load a reference.</p>
      ) : (
        <>
          {props.lotId && !props.commodityId && lot.isPending ? (
            <p role="status">Loading this listing’s canonical commodity…</p>
          ) : lot.isError ? (
            <div role="alert">
              Listing reference context unavailable.{' '}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void lot.refetch();
                }}
              >
                Retry listing context
              </Button>
            </div>
          ) : null}
          {!props.lotId && !props.commodityId ? (
            <>
              <label htmlFor={`${id}-commodity`}>
                Reference commodity (explicit {BRAND_CONFIG.name} selection)
              </label>
              <NativeSelect
                id={`${id}-commodity`}
                value={chosenCommodity}
                onChange={(e) => {
                  setChosenCommodity(e.target.value);
                  setApplied(null);
                }}
                disabled={choices.isPending || choices.isError}
              >
                <NativeSelectOption value="">
                  Select one canonical commodity
                </NativeSelectOption>
                {choices.data?.map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.name} · {c.category_name} · {c.id.slice(-6)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {choices.isError && (
                <div role="alert">
                  Commodity choices unavailable.{' '}
                  <Button
                    type="button"
                    onClick={() => {
                      void choices.refetch();
                    }}
                  >
                    Retry commodity choices
                  </Button>
                </div>
              )}
              <p>
                Free-text RFQs have no inferred commodity or market mapping.
                This selection is for comparison only and does not rewrite the
                requested item.
              </p>
            </>
          ) : (
            <p>
              Listing commodity reference: {commodityId || 'Not recorded'}. An
              operator-reviewed government mapping is still required.
            </p>
          )}
          <label htmlFor={`${id}-state`}>Reference market state</label>
          <Input
            id={`${id}-state`}
            value={state}
            maxLength={80}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
            onChange={(e) => {
              setStateDraft(e.target.value);
              setApplied(null);
            }}
            placeholder="Enter the exact reviewed market state"
          />
          {!massUnit && (
            <p>
              This trade unit cannot be compared with per-kg/quintal/tonne
              wholesale prices. No pack-to-weight conversion is inferred.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={
              !massUnit ||
              !z.uuid().safeParse(commodityId).success ||
              state.trim().length < 2 ||
              lot.isFetching ||
              lot.isError
            }
            onClick={() => setApplied({ commodityId, state: state.trim() })}
          >
            Load reference for this trade unit
          </Button>
          {applied &&
            applied.commodityId === commodityId &&
            applied.state === state.trim() && (
              <OfficialMandiReference
                commodityId={applied.commodityId}
                state={applied.state}
                unit={props.unit}
                userId={viewer}
                businessId={businessId}
              />
            )}
        </>
      )}
    </section>
  );
}
