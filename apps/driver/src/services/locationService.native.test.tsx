import { LocationService } from './locationService';
const mockPermission = jest.fn(),
  mockEnabled = jest.fn(),
  mockWatch = jest.fn();
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  getForegroundPermissionsAsync: () => mockPermission(),
  hasServicesEnabledAsync: () => mockEnabled(),
  watchPositionAsync: (...args: unknown[]) => mockWatch(...args),
}));
beforeEach(() => {
  jest.useFakeTimers();
  mockPermission.mockResolvedValue({ status: 'granted' });
  mockEnabled.mockResolvedValue(true);
  mockWatch.mockReset();
});
afterEach(() => jest.useRealTimers());
it('keeps the fresh device timestamp/coordinates/accuracy without inventing a replacement', async () => {
  const timestamp = Date.now(),
    remove = jest.fn();
  mockWatch.mockImplementation(async (_options, onFix) => {
    jest.advanceTimersByTime(2000);
    onFix({
      coords: { latitude: 21.077878, longitude: 72.874464, accuracy: 5.2 },
      timestamp,
      mocked: true,
    });
    return { remove };
  });
  const result = await LocationService.getCurrentPosition('trip');
  expect(result).toMatchObject({
    success: true,
    data: {
      tripId: 'trip',
      latitude: 21.077878,
      longitude: 72.874464,
      accuracyMeters: 6,
      capturedAt: new Date(timestamp).toISOString(),
      isSimulated: true,
    },
  });
  await jest.advanceTimersByTimeAsync(0);
  expect(remove).toHaveBeenCalledTimes(1);
});
it('reports denied permission separately without starting a GPS listener', async () => {
  mockPermission.mockResolvedValue({ status: 'denied' });
  expect(await LocationService.getCurrentPosition('trip')).toMatchObject({
    success: false,
    error: { code: 'ERR_LOCATION_DENIED' },
  });
  expect(mockWatch).not.toHaveBeenCalled();
});
it('reports disabled services separately without starting a GPS listener', async () => {
  mockEnabled.mockResolvedValue(false);
  expect(await LocationService.getCurrentPosition('trip')).toMatchObject({
    success: false,
    error: { code: 'ERR_LOCATION_UNAVAILABLE' },
  });
  expect(mockWatch).not.toHaveBeenCalled();
});
