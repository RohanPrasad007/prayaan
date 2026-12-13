import { notificationTarget, notificationRoute } from './notificationTarget';
import { mobileApi } from './api/apiClient';
jest.mock('./api/apiClient', () => ({ mobileApi: { get: jest.fn() } }));
const trip = '550e8400-e29b-41d4-a716-446655440001';
const other = '550e8400-e29b-41d4-a716-446655440002';
beforeEach(() => jest.clearAllMocks());
it('maps typed trip, document, incident and static kinds without confusing aggregates', async () => {
  expect(
    notificationTarget('DRIVER_ASSIGNED', { tripId: trip, aggregateId: other }),
  ).toEqual({ kind: 'trip', id: trip });
  expect(
    notificationTarget('LOAD_VARIANCE_RESOLVED', { aggregateId: trip }),
  ).toEqual({ kind: 'trip', id: trip });
  expect(
    notificationTarget('CONSIGNMENT_READY_FOR_PICKUP', { aggregateId: other }),
  ).toBeUndefined();
  expect(notificationTarget('EWAY_REQUIRED', { tripId: trip })).toEqual({
    kind: 'document',
    id: trip,
  });
  expect(notificationTarget('INCIDENT_UPDATED', { incidentId: other })).toEqual(
    { kind: 'incident', id: other },
  );
  for (const [kind, target] of [
    ['KYC_REJECTED', 'kyc'],
    ['SUPPORT_UPDATED', 'help'],
    ['SOS_ALERT', 'sos'],
  ])
    expect(notificationTarget(kind, {})).toEqual({ kind: target });
  expect(await notificationRoute({ kind: 'trip', id: trip })).toEqual({
    pathname: '/(app)/trip/active',
    params: { tripId: trip },
  });
});
it('translates only supported internal URLs and rejects conflicting or hostile destinations', () => {
  expect(notificationTarget('NOTICE', { actionUrl: `/trips/${trip}` })).toEqual(
    { kind: 'trip', id: trip },
  );
  expect(
    notificationTarget('NOTICE', {
      actionUrl: `/(app)/trip/eway-bill?tripId=${trip}`,
    }),
  ).toEqual({ kind: 'document', id: trip });
  for (const actionUrl of [
    'https://evil.test',
    '//evil.test',
    'javascript:alert(1)',
    '/orders/' + trip,
    '/trips/not-a-uuid',
    '/trips/%2fabc',
    '/\\evil',
  ])
    expect(notificationTarget('NOTICE', { actionUrl })).toBeUndefined();
  expect(
    notificationTarget('TRIP_STARTED', {
      tripId: trip,
      actionUrl: `/trips/${other}`,
    }),
  ).toBeUndefined();
});
it('resolves assignment IDs against authorized assignments and never substitutes another trip', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue([
    { id: other, trip_id: trip, status: 'ACKNOWLEDGED' },
  ]);
  expect(await notificationRoute({ kind: 'assignment', id: other })).toEqual({
    pathname: '/(app)/trip/active',
    params: { tripId: trip },
  });
  await expect(
    notificationRoute({ kind: 'assignment', id: trip }),
  ).rejects.toThrow('no longer available');
  await expect(notificationRoute()).rejects.toThrow('no supported destination');
});

it('routes typed help and SOS events safely despite their web-only links', () => {
  expect(notificationTarget('DRIVER_SOS', { actionUrl: '/drivers' })).toEqual({
    kind: 'sos',
  });
  expect(
    notificationTarget('SUPPORT_UPDATED', { actionUrl: '/support/requests' }),
  ).toEqual({ kind: 'help' });
  expect(
    notificationTarget('CONSIGNMENT_READY_FOR_PICKUP', {
      tripId: trip,
      actionUrl: '/orders/' + other,
    }),
  ).toEqual({ kind: 'trip', id: trip });
});
it('does not navigate a cancelled assignment to a trip', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue([
    { id: other, trip_id: trip, status: 'CANCELLED' },
  ]);
  await expect(
    notificationRoute({ kind: 'assignment', id: other }),
  ).rejects.toThrow('no longer available');
});
