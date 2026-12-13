import { ApiTripRepository } from './ApiTripRepository';
import { ApiShipmentRepository } from './ApiShipmentRepository';
import { mobileApi } from './apiClient';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));

jest.mock('./apiClient', () => ({
  mobileApi: { get: jest.fn(), post: jest.fn() },
  generateIdempotencyKey: jest.fn(() => 'test-key'),
}));

const api = mobileApi as unknown as { get: jest.Mock; post: jest.Mock };

beforeEach(() => jest.resetAllMocks());

it('does not display an empty trip history when the server read fails', async () => {
  api.get.mockRejectedValue(Object.assign(new Error('Network unavailable'), { code: 'OFFLINE' }));
  const result = await new ApiTripRepository().getTripEvents('trip-1');
  expect(result.success).toBe(false);
  if (!result.success) expect(result.error.code).toBe('OFFLINE');
});

it('does not hide failed assignment reads behind an empty shipment list', async () => {
  api.get.mockRejectedValue(new Error('Network unavailable'));
  const repo = new ApiShipmentRepository();
  expect((await repo.getAssignedShipments()).success).toBe(false);
  expect((await repo.getShipmentById('shipment-1')).success).toBe(false);
});

it('does not return a partial list when a trip detail fails', async () => {
  api.get.mockImplementation(async (path: string) => {
    if (path.endsWith('/assignments')) return [{ trip_id: 'trip-1' }];
    if (path.endsWith('/trips')) return [];
    throw new Error('Trip detail unavailable');
  });
  expect((await new ApiShipmentRepository().getAssignedShipments()).success).toBe(false);
});

it('does not acknowledge pending assignments while reading trip history', async () => {
  api.get.mockImplementation(async (path: string) => {
    if (path === '/api/v1/driver/trips') return [{ id: 'trip-1' }];
    if (path === '/api/v1/driver/dashboard') {
      return { driver: { id: 'driver-1' }, displayVehicle: { id: 'vehicle-1' } };
    }
    if (path === '/api/v1/trips/trip-1') {
      return {
        id: 'trip-1',
        status: 'AWAITING_ACK',
        assignments: [{ id: 'assignment-1', driver_id: 'driver-1', status: 'PENDING_ACK' }],
        stops: [],
        consignments: [],
        events: [],
      };
    }
    throw new Error(`Unexpected request: ${path}`);
  });

  const result = await new ApiTripRepository().getTripHistory();
  expect(result.success).toBe(true);
  expect(api.post).not.toHaveBeenCalled();
});
