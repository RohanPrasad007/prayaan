import type { TransportRequest } from '@/models';
import { useRequestMessages } from '@/i18n/requests';
export function RequestFacts({ request }: { request: TransportRequest }) {
  const { t, locale } = useRequestMessages(),
    format = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  const positive = (value: number | undefined) =>
    value != null && Number.isFinite(value) && value > 0
      ? format.format(value)
      : t('unknown');
  const date = (value: string | undefined) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(value))
      : t('unknown');
  const freight =
    request.freightStatus === 'ACCEPTED'
      ? 'fixed'
      : request.freightStatus === 'INDICATIVE'
        ? 'indicative'
        : 'freightUnknown';
  const ready =
    typeof request.cargoReady === 'boolean'
      ? request.cargoReady
        ? 'ready'
        : 'preparing'
      : request.consignmentStatus === 'READY'
        ? 'ready'
        : request.consignmentStatus === 'PENDING'
          ? 'preparing'
          : 'readinessUnknown';
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-ink-muted">{t('cargo')}</dt>
        <dd className="mt-1 break-words">
          {request.cargo?.commodityName || t('unknown')}
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t(freight)}</dt>
        <dd className="mt-1 font-semibold">
          {request.formattedEstimate || t('unknown')}
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('payload')}</dt>
        <dd className="mt-1">
          {positive(request.cargo?.weightKg)}
          {request.cargo?.weightKg > 0 ? ' kg' : ''}
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('volume')}</dt>
        <dd className="mt-1">
          {positive(request.cargo?.volumeM3)}
          {request.cargo?.volumeM3 > 0 ? ' m³' : ''}
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('packages')}</dt>
        <dd className="mt-1">{positive(request.cargo?.packageCount)}</dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('pickup')}</dt>
        <dd className="mt-1">
          {date(request.origin?.windowStart)}
          {request.origin?.windowEnd &&
          Number.isFinite(Date.parse(request.origin.windowEnd))
            ? ` → ${date(request.origin.windowEnd)}`
            : ''}
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('delivery')}</dt>
        <dd className="mt-1">
          {date(request.deadlineAt || request.destination?.windowEnd)}
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('readinessTitle')}</dt>
        <dd className="mt-1 font-semibold">{t(ready)}</dd>
      </div>
    </dl>
  );
}
