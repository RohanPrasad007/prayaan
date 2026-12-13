import { cargoPriceFingerprint } from './platform-tariff.js';

// Correlated with the authorized request's consignment c. RLS still applies.
// Accepted commitments outrank unaccepted references; expiry is relevant only
// before acceptance. Cast int8 before JSON construction to preserve exact paise.
export const transportFreightSql = `(select to_jsonb(f) || jsonb_build_object('amount_minor',f.amount_minor::text)
  from app.freight_estimates f where f.consignment_id=c.id and f.superseded_at is null
    and (f.accepted_at is not null or f.expires_at is null or f.expires_at>now())
  order by (f.accepted_at is not null) desc,
    case when f.accepted_at is not null and f.source='CARRIER_QUOTE' then 0
      when f.accepted_at is not null and f.source='PLATFORM_TARIFF' then 1 else 2 end,
    coalesce(f.accepted_at,f.created_at) desc,f.id desc limit 1)`;

interface FreightRecord {
  id: string;
  amount_minor: string;
  source: string;
  accepted_at: string | null;
  pricing_snapshot?: { cargoFingerprint?: string };
}
export function projectTransportFreight<T extends Record<string, unknown>>(
  row: T,
) {
  const estimate = row.freight_estimate as FreightRecord | null | undefined;
  const stale =
    estimate?.source === 'PLATFORM_TARIFF' &&
    estimate.pricing_snapshot?.cargoFingerprint !== cargoPriceFingerprint(row);
  const usable =
    estimate &&
    !stale &&
    typeof estimate.amount_minor === 'string' &&
    /^\d+$/.test(estimate.amount_minor);
  return {
    ...row,
    freight_estimate: usable ? estimate : null,
    freight_estimate_id: usable ? estimate.id : null,
    freight_amount_minor: usable ? estimate.amount_minor : null,
    freight_status: stale
      ? ('STALE' as const)
      : !usable
        ? ('UNAVAILABLE' as const)
        : estimate.accepted_at
          ? ('ACCEPTED' as const)
          : ('INDICATIVE' as const),
  };
}
