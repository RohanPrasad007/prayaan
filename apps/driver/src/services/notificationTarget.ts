import type { DriverNotificationTarget } from '@/src/models/notification';
import { mobileApi } from './api/apiClient';

const uuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);

// Notification data is untrusted. Translate a small known vocabulary to native
// screens; never pass a backend URL directly to the router or infer a trip ID
// from an aggregate belonging to an assignment/order/document.
export function notificationTarget(
  kindInput: string,
  payload: Record<string, unknown>,
): DriverNotificationTarget | undefined {
  const kind = kindInput.toUpperCase();
  if (/KYC/.test(kind)) return { kind: 'kyc' };
  if (/SUPPORT/.test(kind)) return { kind: 'help' };
  if (/EMERGENCY|SOS/.test(kind)) return { kind: 'sos' };
  if (uuid(payload.incidentId))
    return { kind: 'incident', id: payload.incidentId };
  const action = payload.actionUrl;
  let pathTarget: DriverNotificationTarget | undefined;
  if (typeof action === 'string' && action && action !== '/notifications') {
    if (
      !action.startsWith('/') ||
      action.startsWith('//') ||
      /[\\%#]/.test(action)
    )
      return;
    const [path, query = ''] = action.split('?');
    if (path === '/sos' || path === '/(app)/sos') pathTarget = { kind: 'sos' };
    else if (
      path === '/kyc' ||
      path === '/(app)/kyc' ||
      (/^\/drivers\/[a-f0-9-]+$/i.test(path) &&
        /KYC|DOCUMENT_REVIEW/.test(kind))
    )
      pathTarget = { kind: 'kyc' };
    else if (path === '/help' || path === '/(app)/help')
      pathTarget = { kind: 'help' };
    else {
      const match = path.match(
        /^\/(trips|assignments|incidents)\/([a-f0-9-]+)$/i,
      );
      if (match && uuid(match[2]))
        pathTarget = {
          kind:
            match[1].toLowerCase() === 'trips'
              ? 'trip'
              : match[1].toLowerCase() === 'assignments'
                ? 'assignment'
                : 'incident',
          id: match[2],
        };
      else if (
        [
          '/(app)/trip/active',
          '/(app)/trip/eway-bill',
          '/(app)/trip/documents',
        ].includes(path)
      ) {
        const id = new URLSearchParams(query).get('tripId');
        if (uuid(id))
          pathTarget = {
            kind: path.endsWith('/active') ? 'trip' : 'document',
            id,
          };
      }
    }
    if (!pathTarget && !uuid(payload.tripId)) return;
  }
  if (
    pathTarget &&
    'id' in pathTarget &&
    pathTarget.kind === 'trip' &&
    uuid(payload.tripId) &&
    pathTarget.id !== payload.tripId
  )
    return;
  const tripId = uuid(payload.tripId)
    ? payload.tripId
    : pathTarget?.kind === 'trip'
      ? pathTarget.id
      : /^(TRIP_|LOAD_VARIANCE_|DELIVERY_SUBMITTED|TRIP_DELIVERED)/.test(
            kind,
          ) && uuid(payload.aggregateId)
        ? payload.aggregateId
        : undefined;
  if (/DOCUMENT|EWAY|E_WAY/.test(kind) && tripId)
    return { kind: 'document', id: tripId };
  if (tripId)
    return {
      kind: 'trip',
      id: tripId,
      ...(uuid(payload.consignmentId)
        ? { consignmentId: payload.consignmentId }
        : {}),
    };
  if (pathTarget) return pathTarget;
  if (/^INCIDENT_/.test(kind) && uuid(payload.aggregateId))
    return { kind: 'incident', id: payload.aggregateId };
  if (/ASSIGN/.test(kind) && uuid(payload.assignmentId ?? payload.aggregateId))
    return {
      kind: 'assignment',
      id: String(payload.assignmentId ?? payload.aggregateId),
    };
}

export async function notificationRoute(target?: DriverNotificationTarget) {
  if (!target)
    throw new Error(
      'This alert has no supported destination. Open Shipments or contact your fleet operator.',
    );
  if (target.kind === 'sos') return { pathname: '/(app)/sos' as const };
  if (target.kind === 'kyc') return { pathname: '/(app)/kyc' as const };
  if (target.kind === 'help') return { pathname: '/(app)/help' as const };
  if (target.kind === 'incident')
    return {
      pathname: '/(app)/incident/[id]' as const,
      params: { id: target.id },
    };
  if (target.kind === 'assignment') {
    const rows = await mobileApi.get<any[]>('/api/v1/driver/assignments');
    const row = Array.isArray(rows)
      ? rows.find(
          (r) =>
            r.id === target.id &&
            ['PENDING_ACK', 'ACKNOWLEDGED', 'COMPLETED'].includes(r.status),
        )
      : undefined;
    if (!uuid(row?.trip_id))
      throw new Error(
        'This assignment is no longer available to your driver account. Refresh Shipments.',
      );
    return {
      pathname: '/(app)/trip/active' as const,
      params: { tripId: row.trip_id },
    };
  }
  if (!('id' in target)) throw new Error('Alert destination is unavailable.');
  return {
    pathname:
      target.kind === 'document'
        ? ('/(app)/trip/eway-bill' as const)
        : ('/(app)/trip/active' as const),
    params: {
      tripId: target.id,
      ...(target.consignmentId ? { consignmentId: target.consignmentId } : {}),
    },
  };
}
