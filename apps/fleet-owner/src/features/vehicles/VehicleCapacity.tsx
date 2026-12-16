'use client';
import type { Vehicle } from '@/models';
import { useVehicleMessages } from '@/i18n/vehicles';
export function VehicleCapacity({ vehicle }: { vehicle: Vehicle }) {
  const { t, locale } = useVehicleMessages();
  const n = (v: number | undefined | null) =>
    v != null && Number.isFinite(v) && v > 0
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(v)
      : '—';
  return (
    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-ink-muted">{t('payload')}</dt>
        <dd className="mt-1 font-semibold tabular-nums">
          {n(vehicle.capacity?.payloadKg)} kg /{' '}
          {n(vehicle.capacity?.payloadTonnes)} t
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('volume')}</dt>
        <dd className="mt-1 font-semibold tabular-nums">
          {n(vehicle.capacity?.volumeM3)} m³
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">{t('length')}</dt>
        <dd className="mt-1 font-semibold tabular-nums">
          {vehicle.maxCargoLengthM != null && vehicle.maxCargoLengthM > 0 ? (
            <>{n(vehicle.maxCargoLengthM)} m</>
          ) : (
            t('unknown')
          )}
        </dd>
      </div>
    </dl>
  );
}
