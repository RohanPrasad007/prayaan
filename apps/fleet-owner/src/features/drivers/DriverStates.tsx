import type { Driver, DriverAssignment } from '@/models';
import { Link } from '@/lib/navigation';
import { useDriverMessages } from '@/i18n/drivers';
import {
  accountState,
  driverAssignments,
  driverDuty,
  recordedKyc,
} from './model';
export function DriverStates({
  driver,
  assignments,
}: {
  driver: Driver;
  assignments: DriverAssignment[] | null;
}) {
  const { t } = useDriverMessages(),
    active = driverAssignments(driver, assignments);
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          [t('activation'), t(accountState(driver))],
          [t('kyc'), t(recordedKyc(driver))],
          [t('duty'), t(driverDuty(driver, assignments))],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-line bg-sand-canvas p-3"
          >
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="mt-1 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="text-sm text-ink-muted">{t('assignment')}</p>
        {active.length ? (
          active.map((a) => (
            <Link
              key={a.id}
              className="inline-flex min-h-11 items-center font-semibold break-all text-rust underline"
              to={`/assignments/${encodeURIComponent(a.id)}`}
            >
              {t('reviewTrip')} · {a.publicRef || a.driverName}
            </Link>
          ))
        ) : (
          <p className="mt-1">
            {t(
              assignments == null ||
                assignments.length >= 100 ||
                driverDuty(driver, assignments) === 'ON_ASSIGNMENT'
                ? 'assignmentUnknown'
                : 'noAssignment',
            )}
          </p>
        )}
      </div>
    </div>
  );
}
