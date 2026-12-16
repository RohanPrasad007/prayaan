import { gpsObservation, queuedGpsPoint } from './gpsPresentation';
import type { SyncOperation } from '@/src/models/sync';
const now = Date.parse('2026-12-14T10:06:00Z');
const point = {
  tripId: 'trip',
  latitude: 21,
  longitude: 73,
  accuracyMeters: 0,
  capturedAt: '2026-12-14T10:00:00Z',
};
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(now);
});
afterEach(() => jest.useRealTimers());
it('uses capture time rather than a new UI timestamp and retains zero accuracy', () => {
  expect(gpsObservation(point, now)).toEqual({
    capturedAt: point.capturedAt,
    ageSeconds: 360,
    accuracyMeters: 0,
    simulated: false,
  });
});
it.each([
  { capturedAt: 'invalid' },
  { capturedAt: '2026-12-14T11:00:00Z' },
  { latitude: 999 },
])('rejects invalid/future observations: %j', (change) =>
  expect(gpsObservation({ ...point, ...change }, now)).toBeNull(),
);
it('keeps unknown accuracy unknown and marks mocked observations', () =>
  expect(
    gpsObservation({ ...point, accuracyMeters: NaN, isSimulated: true }, now),
  ).toMatchObject({ accuracyMeters: null, simulated: true }));
it('reads the actual event timestamp, not queue creation or confirmation time', () => {
  const operation = {
    actionType: 'location_telematics',
    createdAt: '2026-12-14T10:05:00Z',
    confirmedAt: '2026-12-14T10:06:00Z',
    payload: {
      kind: 'location_ping',
      tripId: 'trip',
      body: { events: [{ ...point, accuracyM: 12 }] },
    },
  } as unknown as SyncOperation;
  expect(queuedGpsPoint(operation)).toMatchObject({
    capturedAt: point.capturedAt,
    accuracyMeters: 12,
  });
  expect(
    queuedGpsPoint({
      ...operation,
      payload: { kind: 'location_ping', tripId: 'trip', body: { events: [] } },
    }),
  ).toBeUndefined();
  expect(
    queuedGpsPoint({ ...operation, actionType: 'incident' }),
  ).toBeUndefined();
});
