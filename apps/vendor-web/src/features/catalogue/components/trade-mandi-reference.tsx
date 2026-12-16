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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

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
      aria-label={vt('mf0ea53965b44')}
      className="flex flex-col gap-3 rounded border p-3 text-sm"
    >
      <h3 className="font-semibold">{vt('m36e124289b43')}</h3>
      <p>{vt('m27e6e1125961')}</p>
      {!allowed ? (
        <p>{vt('mf879840f6070')}</p>
      ) : (
        <>
          {props.lotId && !props.commodityId && lot.isPending ? (
            <p role="status">{vt('m9a9a9492b0d4')}</p>
          ) : lot.isError ? (
            <div role="alert">
              {vt('m0ce12e46a21f')}{' '}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void lot.refetch();
                }}
              >
                {vt('m2f387219278d')}
              </Button>
            </div>
          ) : null}
          {!props.lotId && !props.commodityId ? (
            <>
              <label htmlFor={`${id}-commodity`}>
                {vt('m4f1d9d558bd5')} {BRAND_CONFIG.name} {vt('m572cf05bd443')}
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
                  {vt('m59de892717df')}
                </NativeSelectOption>
                {choices.data?.map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.name} · {c.category_name} · {c.id.slice(-6)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {choices.isError && (
                <div role="alert">
                  {vt('m2481b8d81136')}{' '}
                  <Button
                    type="button"
                    onClick={() => {
                      void choices.refetch();
                    }}
                  >
                    {vt('m1c368ad7661f')}
                  </Button>
                </div>
              )}
              <p>{vt('m91cf0b37e5f1')}</p>
            </>
          ) : (
            <p>
              {vt('m207a5ab3a878')} {commodityId || vt('mb37c7879f6c3')}
              {vt('md52c88a6c68f')}
            </p>
          )}
          <label htmlFor={`${id}-state`}>{vt('m88f5e706f4f9')}</label>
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
            placeholder={vt('m1f69d83469ab')}
          />
          {!massUnit && <p>{vt('m4fc18234eae6')}</p>}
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
            {vt('ma83c60f887e8')}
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
