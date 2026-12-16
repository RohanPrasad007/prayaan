import { ApiShipmentRepository } from './ApiShipmentRepository';
import { mobileApi } from './apiClient';
jest.mock('./apiClient', () => ({
  mobileApi: { get: jest.fn(), post: jest.fn() },
  generateIdempotencyKey: jest.fn(),
}));
const get = mobileApi.get as jest.Mock;
beforeEach(() => jest.resetAllMocks());
function stub(consignments: any[]) {
  get.mockImplementation(async (path: string) => {
    if (path.endsWith('/assignments')) return [{ trip_id: 'trip-1' }];
    if (path === '/api/v1/driver/trips') return [];
    return { id: 'trip-1', status: 'IN_PROGRESS', consignments, stops: [] };
  });
}
it('uses per-consignment status, readiness and actual order reference without fake timestamps', async () => {
  stub([
    {
      id: 'cargo-delivered',
      public_ref: 'CON-1',
      order_id: 'order-1',
      status: 'DELIVERED',
      is_cargo_ready: true,
    },
    {
      id: 'cargo-active',
      status: 'IN_TRANSIT',
      cargo_measurement_source: 'PROVISIONAL',
    },
  ]);
  const result = await new ApiShipmentRepository().getAssignedShipments();
  if (!result.success) throw new Error(result.error.message);
  expect(result.data.map((s) => s.status)).toEqual(['delivered', 'in_transit']);
  expect(result.data[0]).toMatchObject({
    plannedPickupAt: '',
    plannedDeliveryAt: '',
    createdAt: '',
    updatedAt: '',
    cargoReady: true,
    cargoItemSource: 'CARGO_TOTALS',
    orderReference: 'order-1',
  });
  expect(result.data[1]).toMatchObject({
    cargoMeasurementSource: 'PROVISIONAL',
  });
  expect(result.data[1].cargoReady).toBeUndefined();
});
it('does not invent standalone packages, identities or a next-day schedule', async () => {
  stub([]);
  const result = await new ApiShipmentRepository().getAssignedShipments();
  if (!result.success) throw new Error(result.error.message);
  expect(result.data[0].cargoItems[0].packageCount).toBeUndefined();
  expect(result.data[0]).toMatchObject({
    assignedDriverId: '',
    assignedVehicleId: '',
    plannedPickupAt: '',
    plannedDeliveryAt: '',
    createdAt: '',
    updatedAt: '',
  });
});
