import { sosLocationState, confirmedFleetAlert } from './sosPresentation';
const now = Date.parse('2026-12-14T12:00:00Z');
const location = {
  tripId: 'trip',
  latitude: 21,
  longitude: 72,
  accuracyMeters: 5,
  capturedAt: new Date(now - 60_000).toISOString(),
};
it('keeps a fresh real fix separate from stale/future/simulated/unavailable GPS', () => {
  expect(sosLocationState(location, now)).toEqual({
    ageSeconds: 60,
    fresh: true,
  });
  for (const input of [
    null,
    { ...location, isSimulated: true },
    { ...location, capturedAt: new Date(now + 1).toISOString() },
    { ...location, capturedAt: 'unknown' },
    { ...location, latitude: 200 },
  ])
    expect(sosLocationState(input, now).fresh).toBe(false);
  expect(
    sosLocationState(
      { ...location, capturedAt: new Date(now - 300_000).toISOString() },
      now,
    ),
  ).toEqual({ ageSeconds: 300, fresh: false });
});
it('requires an actual dated server receipt and positive integer recipient count', () => {
  expect(
    confirmedFleetAlert({
      recordedAt: new Date(now).toISOString(),
      recipientCount: 1,
    }),
  ).toBe(true);
  for (const value of [
    null,
    {},
    { recordedAt: 'unknown', recipientCount: 1 },
    { recordedAt: new Date(now).toISOString() },
    { recordedAt: new Date(now).toISOString(), recipientCount: 0 },
  ])
    expect(confirmedFleetAlert(value)).toBe(false);
});
