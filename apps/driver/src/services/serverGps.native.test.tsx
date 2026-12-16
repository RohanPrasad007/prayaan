import { readServerGps, serverGpsPoint } from './serverGps';
import { mobileApi } from './api/apiClient';
jest.mock('./api/apiClient', () => ({ mobileApi: { get: jest.fn() } }));
const row = {
  trip_id: 'trip',
  driver_id: 'driver',
  latitude: '21.077878',
  longitude: '72.874464',
  accuracy_m: '5',
  captured_at: '2026-12-14T10:00:00Z',
};
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-14T10:05:00Z'));
});
afterEach(() => jest.useRealTimers());
it('reads the existing Driver-scoped endpoint and retains the server capture timestamp', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue({
    tripId: 'trip',
    latest: row,
  });
  expect(await readServerGps('trip', 'driver')).toEqual({
    tripId: 'trip',
    latitude: 21.077878,
    longitude: 72.874464,
    accuracyMeters: 5,
    capturedAt: row.captured_at,
  });
  expect(mobileApi.get).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/location',
  );
});
it('keeps a confirmed absence distinct from an unavailable/invalid response', () => {
  expect(
    serverGpsPoint({ tripId: 'trip', latest: null }, 'trip', 'driver'),
  ).toBeNull();
  expect(() => serverGpsPoint({ tripId: 'trip' }, 'trip', 'driver')).toThrow();
});
it.each([
  { trip_id: 'other' },
  { driver_id: 'other' },
  { latitude: '' },
  { accuracy_m: null },
  { captured_at: '2026-12-14T11:00:00Z' },
])('rejects foreign or incomplete observations: %j', (change) =>
  expect(() =>
    serverGpsPoint(
      { tripId: 'trip', latest: { ...row, ...change } },
      'trip',
      'driver',
    ),
  ).toThrow(),
);
