'use client';
import { BRAND_CONFIG } from '@/config/brand';

import { useQuery } from '@tanstack/react-query';
import { vtFetch } from '@/lib/api-client';
import { toBackendUnit } from '@/lib/unit-adapter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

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
    <Card aria-label="Official mandi price reference">
      <CardHeader>
        <CardTitle>Official mandi price reference</CardTitle>
        {enabled && (
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch();
            }}
          >
            Refresh official reference
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!enabled ? (
          <p>
            No reviewed official price reference is available for this lot and
            unit.
          </p>
        ) : query.isPending ? (
          <p>Loading official reference…</p>
        ) : query.isError ? (
          <div role="alert">
            Official price reference is unavailable right now.{' '}
            <Button
              type="button"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => {
                void query.refetch();
              }}
            >
              Retry official reference
            </Button>
          </div>
        ) : prices.length === 0 ? (
          <p>
            No reviewed official price reference is available for this lot.{' '}
            {reference?.status === 'UNMAPPED'
              ? 'A commodity and state mapping is required.'
              : reference?.status === 'UNAVAILABLE'
                ? 'The provider and usable saved observations are unavailable.'
                : reference?.status === 'NO_DATA'
                  ? 'The reviewed mapping has no matching reported observation.'
                  : 'No usable reported observation was returned.'}
          </p>
        ) : (
          <>
            <p>
              {sourceLabel} ·{' '}
              {reference?.status === 'AVAILABLE' &&
              ['LIVE', 'CACHE'].includes(reference.sourceMode) &&
              prices.every((p) => p.freshness === 'CURRENT')
                ? 'Current reference'
                : 'Stale or unconfirmed reference'}{' '}
              · {state}
            </p>
            <p>
              Requested unit: {unitCode}. Last fetched:{' '}
              {reference?.fetchedAt ?? 'Not supplied'}. Showing up to five
              returned market observations; this is not every market.
            </p>
            <p>
              The official source reports INR per quintal. {BRAND_CONFIG.name}{' '}
              supplies the converted reference for the requested mass unit; no
              package weight is guessed.
            </p>
            <ul className="space-y-2">
              {prices.map((price, index) => (
                <li
                  key={`${price.market}-${price.arrivalDate}-${price.variety}-${index}`}
                  className="rounded-md border p-3"
                >
                  <p className="font-medium">
                    {price.market} · {price.variety || 'Variety not supplied'}
                    {price.grade ? ` · ${price.grade}` : ''}
                  </p>
                  <p>
                    Reported {price.arrivalDate} ·{' '}
                    {price.freshness === 'CURRENT'
                      ? 'Current'
                      : price.freshness === 'STALE'
                        ? 'Stale'
                        : 'Unknown freshness'}{' '}
                    observation
                  </p>
                  <p>
                    Min {rupees(price.minPriceMinorPerUnit)} · Modal{' '}
                    {rupees(price.modalPriceMinorPerUnit)} · Max{' '}
                    {rupees(price.maxPriceMinorPerUnit)} / {unit}
                  </p>
                </li>
              ))}
            </ul>
            <p>
              Wholesale reference only. Seller prices and deals are not changed
              automatically.
            </p>
          </>
        )}
        <p className="text-muted-foreground">
          Source: Agmarknet via Government of India Open Government Data.{' '}
          <a
            className="underline"
            href="https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity"
            target="_blank"
            rel="noreferrer"
          >
            Dataset
          </a>{' '}
          ·{' '}
          <a
            className="underline"
            href="https://data.gov.in/Godl"
            target="_blank"
            rel="noreferrer"
          >
            Government Open Data License
          </a>
          .
        </p>
      </CardContent>
    </Card>
  );
}
