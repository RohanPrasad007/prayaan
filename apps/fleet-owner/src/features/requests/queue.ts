import type { TransportRequest, DriverAssignment } from '@/models';
export function stage(request: TransportRequest) {
  const raw =
    request.sourceStatus === undefined
      ? request.status
      : request.sourceStatus?.toUpperCase();
  if (
    ['OPEN', 'OPEN_POOL', 'NEW', 'PENDING', 'PENDING_ACCEPTANCE'].includes(
      raw ?? '',
    )
  )
    return 'NEW';
  if (['REVIEWING', 'UNDER_REVIEW'].includes(raw ?? '')) return 'REVIEWING';
  if (['ACCEPTED', 'CONFIRMED', 'ASSIGNED', 'ALLOCATED'].includes(raw ?? ''))
    return 'ACCEPTED';
  if (['REJECTED', 'DECLINED'].includes(raw ?? '')) return 'REJECTED';
  if (['EXPIRED', 'TIMED_OUT'].includes(raw ?? '')) return 'EXPIRED';
  if (raw === 'CANCELLED') return 'CANCELLED';
  return 'UNKNOWN';
}
export function requestAssignments(
  request: TransportRequest,
  items: DriverAssignment[] | null,
) {
  return (items ?? []).filter(
    (a) =>
      a.transportRequestId === request.id &&
      !['COMPLETED', 'REASSIGNED', 'CANCELLED'].includes(a.status),
  );
}
export function actionable(request: TransportRequest, businessId: string) {
  return (
    request.ownershipKnown !== false &&
    (!request.ownerBusinessId || request.ownerBusinessId === businessId) &&
    ['NEW', 'REVIEWING'].includes(stage(request))
  );
}
export function prioritize(items: TransportRequest[], businessId: string) {
  return [...items].sort(
    (a, b) =>
      Number(actionable(b, businessId)) - Number(actionable(a, businessId)) ||
      (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
      a.id.localeCompare(b.id),
  );
}
