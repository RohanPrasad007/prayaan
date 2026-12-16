import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { AlertTriangle, MapPin } from 'lucide-react';
import type { DriverAssignment } from '@/models';
import { Link } from '@/lib/navigation';
import { dashboardStatusKey } from '@/i18n/dashboard';
import {
  loadDashboardTrip,
  loadDashboardGps,
  nextDashboardStop,
  stopAddress,
} from './trip-snapshot';

export function DashboardTrip({
  assignment,
  actorId,
  businessId,
}: {
  assignment: DriverAssignment;
  actorId: string;
  businessId: string;
}) {
  const { t, language } = useVtNamespace('vtFleetDashboard');
  const trip = useQuery({
    queryKey: [
      'fleet',
      'dashboard-trip',
      actorId,
      businessId,
      assignment.tripId,
      'route',
    ],
    retry: false,
    queryFn: () => loadDashboardTrip(assignment.tripId, businessId),
    enabled: Boolean(assignment.tripId),
    refetchOnWindowFocus: false,
  });
  const gps = useQuery({
    queryKey: [
      'fleet',
      'dashboard-trip',
      actorId,
      businessId,
      assignment.tripId,
      'gps',
    ],
    retry: false,
    queryFn: () => loadDashboardGps(assignment.tripId, businessId),
    enabled: Boolean(assignment.tripId),
    refetchOnWindowFocus: false,
  });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setNow(Date.now());
  }, [gps.dataUpdatedAt]);
  const captured = gps.data?.latest?.captured_at;
  const time = captured ? Date.parse(captured) : NaN;
  const valid = Number.isFinite(time) && time <= now;
  const minutes = valid ? Math.floor((now - time) / 60_000) : null;
  const stop = trip.data ? nextDashboardStop(trip.data) : null;
  const address = stop ? stopAddress(stop) : null;
  const key = dashboardStatusKey(assignment.status);
  return (
    <article
      data-testid="dashboard-trip"
      className="min-w-0 space-y-3 rounded-btn border border-line bg-surface-subtle/40 p-4 text-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            className="inline-flex min-h-11 items-center font-bold break-all text-rust underline"
            to={`/assignments/${encodeURIComponent(assignment.id)}`}
          >
            {(assignment.vehicleRegistration === 'Not supplied'
              ? null
              : assignment.vehicleRegistration) ||
              assignment.publicRef ||
              assignment.id}
          </Link>
          <p className="break-words text-ink-muted">
            {assignment.driverName && assignment.driverName !== 'Not supplied'
              ? assignment.driverName
              : t('assignedDriver')}
          </p>
        </div>
        <span className="flex items-center gap-1 rounded-chip border border-line bg-white px-2 py-1">
          {['DISCREPANCY', 'ACK_OVERDUE'].includes(assignment.status) && (
            <AlertTriangle size={15} aria-hidden="true" />
          )}
          {key ? t(`statuses.${key}`) : t('statusUnavailable')}
        </span>
      </div>
      <p className="break-all text-ink-muted">
        {assignment.publicRef || assignment.transportRequestRef}
      </p>
      <div>
        <p className="font-semibold">{t('nextStop')}</p>
        <p className="break-words text-ink-muted">
          {trip.isPending
            ? t('tripLoading')
            : trip.isError
              ? t('tripReadFailed')
              : (address ?? t('stopUnknown'))}
        </p>
      </div>
      <p
        data-testid="trip-gps-age"
        className="flex items-start gap-2 text-ink-muted"
      >
        <MapPin size={16} aria-hidden="true" />
        <span>
          {gps.isError
            ? t('gpsFailed')
            : minutes === null
              ? t('gpsUnknown')
              : t(gps.data?.stale || minutes >= 5 ? 'gpsStale' : 'gpsAge', {
                  total: new Intl.NumberFormat(indianLocales[language]).format(
                    minutes,
                  ),
                })}
        </span>
      </p>
      {(trip.isError || gps.isError) && (
        <button
          type="button"
          className="min-h-11 font-semibold text-rust underline"
          disabled={trip.isFetching || gps.isFetching}
          onClick={() => {
            if (trip.isError) void trip.refetch();
            if (gps.isError) void gps.refetch();
          }}
        >
          {t('retryTrip')}
        </button>
      )}
    </article>
  );
}
