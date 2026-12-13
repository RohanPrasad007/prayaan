import { recheckSavedPickup } from './recheckSavedPickup';
import { mobileApi } from './apiClient';
jest.mock('./apiClient', () => ({ mobileApi: { post: jest.fn() } }));
beforeEach(() => jest.clearAllMocks());
it('sends only an explicit empty-payload recheck and validates the selected event', async () => {
  (mobileApi.post as jest.Mock).mockResolvedValue({
    eventId: 'event',
    status: 'RECORDED',
    rechecked: true,
  });
  expect(await recheckSavedPickup('trip', 'event')).toMatchObject({
    rechecked: true,
  });
  expect(mobileApi.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/load-events/event/recheck',
    {},
  );
});
it('does not silently retry or accept an unknown or different saved event', async () => {
  (mobileApi.post as jest.Mock).mockResolvedValue({
    eventId: 'other',
    status: 'RECORDED',
    rechecked: true,
  });
  await expect(recheckSavedPickup('trip', 'event')).rejects.toThrow(
    'could not be confirmed',
  );
  expect(mobileApi.post).toHaveBeenCalledTimes(1);
});
