'use client';
import { BRAND_CONFIG } from '@/config/brand';
import Link from 'next/link';
import type { TransportRequest } from '@/models/transportRequest';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

const labels = {
  ACCEPTED: 'Accepted freight',
  INDICATIVE: 'Indicative estimate',
  STALE: 'Freight needs refresh',
  UNAVAILABLE: 'Freight unavailable',
};
export function FreightPriceSummary({
  request,
}: {
  request: TransportRequest;
}) {
  const vt = useWorkflowMessages();

  const status = request.freightStatus ?? 'UNAVAILABLE';
  const usable = status === 'ACCEPTED' || status === 'INDICATIVE';
  return (
    <section
      aria-label={vt('m6370bd395ee4')}
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-archivo text-base font-bold">{labels[status]}</h2>
        <span className="rounded-chip border border-line px-2 py-1 font-mono text-xs">
          {status}
        </span>
      </div>
      <p
        data-testid="estimate-total-amount"
        className="font-mono text-xl font-bold break-all text-rust"
      >
        {usable
          ? request.formattedEstimate || vt('m6ea97c53df00')
          : vt('m6ea97c53df00')}
      </p>
      <p className="text-sm text-ink-muted">
        {status === 'ACCEPTED'
          ? vt('m0c0ce9838804')
          : status === 'INDICATIVE'
            ? vt('m0878b6a8b81b')
            : status === 'STALE'
              ? vt('m3386697fef53')
              : vt('mb71a0b7b0056')}
      </p>
      {request.freightSource && usable && (
        <p className="font-mono text-xs text-ink-muted">
          {vt('mc707ee4ecc24')} {request.freightSource}
        </p>
      )}
      <Link
        href="/quotes"
        className="inline-flex min-h-11 items-center underline"
      >
        {vt('mdcc839a4015c')} {BRAND_CONFIG.name} {vt('m022802e6003d')}
      </Link>
    </section>
  );
}
