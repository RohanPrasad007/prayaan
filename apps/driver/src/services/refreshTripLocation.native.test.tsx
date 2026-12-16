import {
  refreshTripLocation,
  refreshTripLocationWithPermission,
} from './refreshTripLocation';
import { createSuccess, createError } from '@/src/models/common';
const point = {
  tripId: 'trip',
  latitude: 19,
  longitude: 73,
  accuracyMeters: 8,
  capturedAt: '2026-12-08T00:00:00Z',
};
it('reports separate permission, acquisition and upload phases; success still depends on record confirmation', async () => {
  const phases: string[] = [];
  const result = await refreshTripLocationWithPermission('trip', {
    checkPermission: async () => true,
    requestPermission: jest.fn(),
    capture: async () => {
      expect(phases).toEqual(['permission', 'acquiring']);
      return createSuccess(point);
    },
    record: async () => {
      expect(phases).toEqual(['permission', 'acquiring', 'uploading']);
      return createError('LOCATION_REJECTED', 'Server rejected this fix');
    },
    onPhase: (phase) => phases.push(phase),
  });
  expect(result.error?.code).toBe('LOCATION_REJECTED');
  expect(result.point).toBeUndefined();
});
it('keeps a durably queued fix available with offline feedback', async () => {
  const capture = jest.fn().mockResolvedValue(createSuccess(point));
  const record = jest
    .fn()
    .mockResolvedValue(createError('QUEUED_OFFLINE', 'Saved for replay', true));
  expect(await refreshTripLocation('trip', { capture, record })).toEqual({
    point,
    queued: true,
    message: 'Saved for replay',
  });
  expect(record).toHaveBeenCalledWith(point);
});
it('returns a confirmed fix without offline feedback', async () => {
  expect(
    await refreshTripLocation('trip', {
      capture: async () => createSuccess(point),
      record: async () => createSuccess(undefined),
    }),
  ).toEqual({ point, queued: false });
});
it.each(['LOCATION_REJECTED', 'SYNC_STORAGE_ERROR', 'SYNC_REPLAY_ERROR'])(
  'preserves failure without displaying an unsaved fix: %s',
  async (code) => {
    const outcome = await refreshTripLocation('trip', {
      capture: async () => createSuccess(point),
      record: async () => createError(code, 'Failed', true),
    });
    expect(outcome).toEqual({
      title: 'GPS Upload Failed',
      error: expect.objectContaining({
        code,
        message: 'Failed',
        retryable: true,
      }),
    });
    expect(outcome.point).toBeUndefined();
  },
);
it('does not upload when location permission is denied', async () => {
  const record = jest.fn();
  const result = await refreshTripLocation('trip', {
    capture: async () =>
      createError('ERR_LOCATION_DENIED', 'Permission denied', false),
    record,
  });
  expect(result.error?.code).toBe('ERR_LOCATION_DENIED');
  expect(record).not.toHaveBeenCalled();
});

it('requests VT location permission and uploads the captured fix after approval', async () => {
  const checkPermission = jest.fn(async () => false);
  const requestPermission = jest.fn(async () => createSuccess(true));
  const capture = jest.fn(async () => createSuccess(point));
  const record = jest.fn(async () => createSuccess(undefined));
  expect(
    await refreshTripLocationWithPermission('trip', {
      checkPermission,
      requestPermission,
      capture,
      record,
    }),
  ).toEqual({ point, queued: false });
  expect(requestPermission).toHaveBeenCalledTimes(1);
  expect(capture).toHaveBeenCalledWith('trip');
  expect(record).toHaveBeenCalledWith(point);
});
it('does not prompt again if VT already has location permission', async () => {
  const requestPermission = jest.fn();
  await refreshTripLocationWithPermission('trip', {
    checkPermission: async () => true,
    requestPermission,
    capture: async () => createSuccess(point),
    record: async () => createSuccess(undefined),
  });
  expect(requestPermission).not.toHaveBeenCalled();
});
it('does not capture or upload when the Driver declines VT location permission', async () => {
  const capture = jest.fn(),
    record = jest.fn();
  const result = await refreshTripLocationWithPermission('trip', {
    checkPermission: async () => false,
    requestPermission: async () => createSuccess(false),
    capture,
    record,
  });
  expect(result.error?.code).toBe('ERR_LOCATION_DENIED');
  expect(capture).not.toHaveBeenCalled();
  expect(record).not.toHaveBeenCalled();
});
it('preserves an offline queue result after location permission is granted', async () => {
  const result = await refreshTripLocationWithPermission('trip', {
    checkPermission: async () => false,
    requestPermission: async () => createSuccess(true),
    capture: async () => createSuccess(point),
    record: async () => createError('QUEUED_OFFLINE', 'Saved for replay', true),
  });
  expect(result.queued).toBe(true);
});
