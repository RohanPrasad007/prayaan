import { BRAND_CONFIG } from '@/config/brand';
import Link from 'next/link';
import type { TransportRequest } from '@/models/transportRequest';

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
  const status = request.freightStatus ?? 'UNAVAILABLE';
  const usable = status === 'ACCEPTED' || status === 'INDICATIVE';
  return (
    <section
      aria-label="Recorded freight"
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
          ? request.formattedEstimate || 'Amount unavailable'
          : 'Amount unavailable'}
      </p>
      <p className="text-sm text-ink-muted">
        {status === 'ACCEPTED'
          ? 'Recorded accepted freight. This is not confirmation of payment or bank credit.'
          : status === 'INDICATIVE'
            ? 'Reference only. Buyer acceptance is required; this is not an agreed price.'
            : status === 'STALE'
              ? 'The prior price no longer matches current cargo or routing. Refresh and obtain Buyer approval of the current price.'
              : 'No usable freight amount was returned. Refresh the request before relying on a price.'}
      </p>
      {request.freightSource && usable && (
        <p className="font-mono text-xs text-ink-muted">
          Source: {request.freightSource}
        </p>
      )}
      <Link
        href="/quotes"
        className="inline-flex min-h-11 items-center underline"
      >
        View {BRAND_CONFIG.name} freight pricing
      </Link>
    </section>
  );
}
