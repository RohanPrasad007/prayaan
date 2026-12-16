import type { LocationPoint } from '@/src/models';
/** SOS may be sent without GPS; stale, future and simulated fixes are never called current. */
export function sosLocationState(
  location: LocationPoint | null,
  now = Date.now(),
) {
  if (
    !location ||
    location.isSimulated ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    Math.abs(location.latitude) > 90 ||
    Math.abs(location.longitude) > 180
  )
    return { ageSeconds: undefined, fresh: false };
  const age = now - Date.parse(location.capturedAt);
  if (!Number.isFinite(age) || age < 0)
    return { ageSeconds: undefined, fresh: false };
  return { ageSeconds: Math.floor(age / 1000), fresh: age < 300_000 };
}
export function confirmedFleetAlert(
  value: unknown,
): value is { recordedAt: string; recipientCount: number } {
  const receipt = value as {
    recordedAt?: unknown;
    recipientCount?: unknown;
  } | null;
  return (
    typeof receipt?.recordedAt === 'string' &&
    Number.isFinite(Date.parse(receipt.recordedAt)) &&
    typeof receipt.recipientCount === 'number' &&
    Number.isInteger(receipt.recipientCount) &&
    receipt.recipientCount >= 1
  );
}
