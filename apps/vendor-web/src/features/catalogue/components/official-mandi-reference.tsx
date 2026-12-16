'use client';
import { BRAND_CONFIG } from '@/config/brand';

import { useQuery } from '@tanstack/react-query';
import { vtFetch } from '@/lib/api-client';
import { toBackendUnit } from '@/lib/unit-adapter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

type Price = {
  market: string;
  variety: string;
  grade?: string;
  arrivalDate: string;
  freshness: 'CURRENT' | 'STALE' | 'UNKNOWN';
  unitCode: string;
  minPriceMinorPerUnit: number;
  modalPriceMinorPerUnit: number;
  maxPriceMinorPerUnit: number;
};
type Reference = {
  data: Price[];
  source: 'AGMARKNET_DATA_GOV_IN';
  sourceMode: 'LIVE' | 'CACHE' | 'SNAPSHOT' | 'UNAVAILABLE';
  status: 'AVAILABLE' | 'STALE' | 'UNMAPPED' | 'NO_DATA' | 'UNAVAILABLE';
  fetchedAt: string | null;
};

function validPrice(value: Price, unitCode: string): boolean {
  return Boolean(
    value &&
    value.unitCode === unitCode &&
    typeof value.market === 'string' &&
    value.market.trim() &&
    typeof value.variety === 'string' &&
    (value.grade == null || typeof value.grade === 'string') &&
    ['CURRENT', 'STALE', 'UNKNOWN'].includes(value.freshness) &&
    /^\d{2}\/\d{2}\/\d{4}$/.test(value.arrivalDate) &&
    [
      value.minPriceMinorPerUnit,
      value.modalPriceMinorPerUnit,
      value.maxPriceMinorPerUnit,
    ].every((amount) => Number.isSafeInteger(amount) && amount > 0) &&
    value.minPriceMinorPerUnit <= value.modalPriceMinorPerUnit &&
    value.modalPriceMinorPerUnit <= value.maxPriceMinorPerUnit,
  );
}

function rupees(minor: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function OfficialMandiReference({
  commodityId,
  state,
  unit,
  userId,
  businessId,
}: {
  commodityId?: string;
  state?: string;
  unit: string;
  userId: string;
  businessId: string;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  let unitCode: string | null = null;
  try {
    const selected = toBackendUnit(unit);
    if (['KG', 'QUINTAL', 'MT', 'TONNE'].includes(selected))
      unitCode = selected;
  } catch {
    /* An unsupported unit cannot be compared with wholesale mass prices. */
  }
  const enabled = Boolean(
    commodityId && state && unitCode && userId && businessId,
  );
  const query = useQuery({
    queryKey: [
      'vendor',
      userId,
      businessId,
      'official-mandi',
      commodityId,
      state,
      unitCode,
    ],
    queryFn: async () => {
      const result = await vtFetch<Price[]>(
        '/api/v1/reference/market-prices/mapped',
        {
          params: {
            commodityId,
            state,
            unitCode: unitCode ?? undefined,
            limit: 50,
          },
          cache: 'no-store',
        },
      );
      const body = result as unknown as Reference;
      if (
        !body ||
        body.source !== 'AGMARKNET_DATA_GOV_IN' ||
        !['LIVE', 'CACHE', 'SNAPSHOT', 'UNAVAILABLE'].includes(
          body.sourceMode,
        ) ||
        !['AVAILABLE', 'STALE', 'UNMAPPED', 'NO_DATA', 'UNAVAILABLE'].includes(
          body.status,
        ) ||
        (body.fetchedAt != null && typeof body.fetchedAt !== 'string') ||
        !Array.isArray(body.data) ||
        body.data.some((row) => !validPrice(row, unitCode!)) ||
        (body.sourceMode === 'UNAVAILABLE' && body.data.length > 0)
      )
        throw Error(
          'Official reference response is incomplete or has a different unit.',
        );
      return body;
    },
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const reference = query.data;
  const prices =
    reference?.source === 'AGMARKNET_DATA_GOV_IN' &&
    (reference.status === 'AVAILABLE' || reference.status === 'STALE') &&
    Array.isArray(reference.data) &&
    unitCode
      ? reference.data
          .filter((price) => validPrice(price, unitCode))
          .slice(0, 5)
      : [];
  const sourceLabel =
    reference?.sourceMode === 'LIVE'
      ? 'Live response'
      : reference?.sourceMode === 'CACHE'
        ? 'Cached response'
        : reference?.sourceMode === 'SNAPSHOT'
          ? 'Saved observation'
          : 'Unavailable';

  return (
    <Card aria-label={vt('m8973c64aa6e2')}>
      <CardHeader>
        <CardTitle>{vt('m8973c64aa6e2')}</CardTitle>
        {enabled && (
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch();
            }}
          >
            {vt('mc72fbe487ea5')}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!enabled ? (
          <p>{vt('macf8dd864970')}</p>
        ) : query.isPending ? (
          <p>{vt('ma2f8a6284df8')}</p>
        ) : query.isError ? (
          <div role="alert">
            {vt('m6bc42f36da8a')}{' '}
            <Button
              type="button"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => {
                void query.refetch();
              }}
            >
              {vt('m8db22bb14fbe')}
            </Button>
          </div>
        ) : prices.length === 0 ? (
          <p>
            {vt('m46c1081f53c0')}{' '}
            {reference?.status === 'UNMAPPED'
              ? vt('m5044ceff6733')
              : reference?.status === 'UNAVAILABLE'
                ? vt('m2ba0e89c9681')
                : reference?.status === 'NO_DATA'
                  ? vt('mbea2d33ab040')
                  : vt('m451a0266d1d0')}
          </p>
        ) : (
          <>
            <p>
              {workflowText(sourceLabel)} ·{' '}
              {reference?.status === 'AVAILABLE' &&
              ['LIVE', 'CACHE'].includes(reference.sourceMode) &&
              prices.every((p) => p.freshness === 'CURRENT')
                ? vt('m1bb970d2191a')
                : vt('m8c25bd1be30d')}{' '}
              · {state}
            </p>
            <p>
              {vt('mff74efc74f8c')} {unitCode}
              {vt('m49d25168e61c')}{' '}
              {reference?.fetchedAt ?? vt('m8b427d8a72e0')}
              {vt('mff94bd4470d6')}
            </p>
            <p>
              {vt('md36cae6530c5')} {BRAND_CONFIG.name} {vt('m1902be3ef752')}
            </p>
            <ul className="space-y-2">
              {prices.map((price, index) => (
                <li
                  key={`${price.market}-${price.arrivalDate}-${price.variety}-${index}`}
                  className="rounded-md border p-3"
                >
                  <p className="font-medium">
                    {price.market} · {price.variety || vt('m94126038a681')}
                    {price.grade ? ` · ${price.grade}` : ''}
                  </p>
                  <p>
                    {vt('m34540bb7b089')} {price.arrivalDate} ·{' '}
                    {price.freshness === 'CURRENT'
                      ? vt('me0d1b68224bf')
                      : price.freshness === 'STALE'
                        ? vt('m40c9e59c5e15')
                        : vt('m17119bf8e053')}{' '}
                    {vt('m772c6953848b')}
                  </p>
                  <p>
                    {vt('mdea79332147f')} {rupees(price.minPriceMinorPerUnit)}{' '}
                    {vt('maa29cfc834c0')} {rupees(price.modalPriceMinorPerUnit)}{' '}
                    {vt('m7cfc5960cad8')} {rupees(price.maxPriceMinorPerUnit)} /{' '}
                    {unit}
                  </p>
                </li>
              ))}
            </ul>
            <p>{vt('m963764575930')}</p>
          </>
        )}
        <p className="text-muted-foreground">
          {vt('m09b90e5d1c12')}{' '}
          <a
            className="underline"
            href="https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity"
            target="_blank"
            rel="noreferrer"
          >
            {vt('m4411e525721e')}
          </a>{' '}
          ·{' '}
          <a
            className="underline"
            href="https://data.gov.in/Godl"
            target="_blank"
            rel="noreferrer"
          >
            {vt('m45c33dfeb899')}
          </a>
          .
        </p>
      </CardContent>
    </Card>
  );
}
