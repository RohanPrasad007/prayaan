import React from 'react';
import { render, screen, act } from '@testing-library/react-native';
import SyncScreen from '../../app/(app)/sync';
import { syncRepository } from '@/src/repositories';
let mockDriverId = 'driver-a';
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      { __esModule: true },
      { get: (_target, key) => (key === '__esModule' ? true : () => null) },
    ),
);
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/src/stores/useAuthStore', () => {
  const store = Object.assign(
    (select: any) => select({ driver: { driverId: mockDriverId } }),
    { getState: () => ({ driver: { driverId: mockDriverId } }) },
  );
  return { useAuthStore: store };
});
jest.mock('@/src/repositories', () => ({
  syncRepository: {
    getQueuedOperations: jest.fn(),
    getSyncSummary: jest.fn(),
    batchReplayRetryable: jest.fn(),
  },
}));
const summary = {
  totalCount: 1,
  localCount: 1,
  syncingCount: 0,
  failedCount: 0,
  confirmedCount: 0,
  conflictCount: 0,
};
function operation(status = 'local') {
  return {
    operationId: 'operation-a',
    idempotencyKey: 'key-a',
    actionType: 'location_telematics',
    title: 'Location update',
    description: 'Saved GPS',
    status,
    isRetryable: true,
    retryCount: 0,
    maxRetries: 8,
    createdAt: '2026-12-14T10:05:00Z',
    payload: {
      kind: 'location_ping',
      driverId: 'driver-a',
      tripId: 'trip-a',
      body: {
        events: [
          {
            latitude: 21,
            longitude: 73,
            accuracyM: 5,
            capturedAt: '2026-12-14T10:00:00Z',
          },
        ],
      },
    },
  };
}
beforeEach(() => {
  jest.clearAllMocks();
  mockDriverId = 'driver-a';
  (syncRepository.batchReplayRetryable as jest.Mock).mockResolvedValue({
    success: true,
  });
  (syncRepository.getQueuedOperations as jest.Mock).mockResolvedValue({
    success: true,
    data: [operation()],
  });
  (syncRepository.getSyncSummary as jest.Mock).mockResolvedValue({
    success: true,
    data: summary,
  });
});
it('shows event capture time and pending upload; queue creation is not capture or upload confirmation', async () => {
  await render(<SyncScreen />);
  await screen.findByText('Saved on device · upload pending');
  expect(screen.getByText('Fix captured: 2026-12-14T10:00:00Z')).toBeTruthy();
  expect(screen.queryByText('GPS uploaded to Fleet')).toBeNull();
});
it('uses a confirmed queue record to show uploaded, rather than the presence of GPS coordinates', async () => {
  (syncRepository.getQueuedOperations as jest.Mock).mockResolvedValue({
    success: true,
    data: [operation('confirmed')],
  });
  await render(<SyncScreen />);
  await screen.findByText('GPS uploaded to Fleet');
});
it('retires a pending queue read when the Driver account changes', async () => {
  let release!: (v: unknown) => void;
  (syncRepository.getQueuedOperations as jest.Mock)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    )
    .mockResolvedValue({ success: true, data: [] });
  const view = await render(<SyncScreen />);
  mockDriverId = 'driver-b';
  await view.rerender(<SyncScreen />);
  await act(async () => release({ success: true, data: [operation()] }));
  expect(screen.queryByText('Saved GPS')).toBeNull();
  expect(screen.queryByText('Fix captured: 2026-12-14T10:00:00Z')).toBeNull();
});
