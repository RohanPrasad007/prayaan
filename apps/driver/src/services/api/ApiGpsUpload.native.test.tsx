import { ApiTripRepository } from './ApiTripRepository';
import { mobileApi } from './apiClient';
jest.mock('./apiClient', () => ({
  mobileApi: { post: jest.fn() },
  generateIdempotencyKey: jest.fn(),
}));
jest.mock('@/src/storage/compatible-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null) },
}));
const point = {
  tripId: 'trip',
  latitude: 21,
  longitude: 73,
  accuracyMeters: 8,
  capturedAt: '2026-12-14T10:00:00Z',
};
it.each([null, {}, { acceptedCount: 0 }, { acceptedCount: 2 }])(
  'does not report uploaded without a matching server acceptance: %j',
  async (response) => {
    (mobileApi.post as jest.Mock).mockResolvedValue(response);
    expect(await new ApiTripRepository().recordLocation(point)).toMatchObject({
      success: false,
      error: { code: 'LOCATION_CONFIRMATION_UNAVAILABLE' },
    });
  },
);
it('accepts the exact one-event acknowledgement and preserves the device capture timestamp', async () => {
  (mobileApi.post as jest.Mock).mockResolvedValue({ acceptedCount: 1 });
  expect(await new ApiTripRepository().recordLocation(point)).toMatchObject({
    success: true,
  });
  expect(mobileApi.post).toHaveBeenLastCalledWith(
    '/api/v1/driver/trips/trip/location/batch',
    {
      events: [
        expect.objectContaining({
          capturedAt: point.capturedAt,
          latitude: point.latitude,
          accuracyM: 8,
        }),
      ],
    },
    expect.any(Object),
  );
});
