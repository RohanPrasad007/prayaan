import type { Driver, DriverAssignment } from '@/models';
export function accountState(driver: Driver) {
  const state = (driver.activationStatus ?? driver.status)?.toUpperCase();
  return state === 'ACTIVE'
    ? 'active'
    : state === 'PENDING_ACTIVATION'
      ? 'pending'
      : state === 'SUSPENDED'
        ? 'suspended'
        : 'unknown';
}
export function driverAssignments(
  driver: Driver,
  items: DriverAssignment[] | null,
) {
  return (items ?? []).filter(
    (a) =>
      a.driverId === driver.id &&
      !['COMPLETED', 'CANCELLED', 'REASSIGNED'].includes(a.status),
  );
}
export function driverDuty(driver: Driver, items: DriverAssignment[] | null) {
  if (driverAssignments(driver, items).length) return 'ON_ASSIGNMENT';
  const duty = (
    driver.dutyStatus ??
    (driver.activationStatus !== undefined
      ? driver.activationStatus
      : driver.status)
  )?.toUpperCase();
  if (duty === 'ON_TRIP' || duty === 'ON_ASSIGNMENT') return 'ON_ASSIGNMENT';
  if (duty === 'OFF_DUTY') return 'OFF_DUTY';
  if (items == null || items.length >= 100) return 'UNKNOWN';
  if (duty === 'ON_DUTY' || duty === 'AVAILABLE') return 'AVAILABLE';
  return 'UNKNOWN';
}
export function maskedDriverPhone(phone: string) {
  return phone ? `+91 ••••• ${phone.replace(/\s+/g, '').slice(-5)}` : null;
}

export function recordedKyc(driver: Driver) {
  if (driver.recordedKycStatus === null) return 'unknown';
  if (
    driver.recordedKycStatus !== undefined &&
    ![
      'APPROVED',
      'VERIFIED',
      'REJECTED',
      'PENDING_REVIEW',
      'UPLOADED_AWAITING_REVIEW',
      'SUBMITTED',
      'MANUAL_REVIEW',
      'PENDING',
      'NOT_UPLOADED',
      'UNVERIFIED',
    ].includes(driver.recordedKycStatus.toUpperCase())
  )
    return 'unknown';
  return driver.kycStatus;
}
