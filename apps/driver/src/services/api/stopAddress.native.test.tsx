import { mapStopAddress, tripEndpointStops } from './stopAddress';
import { ApiShipmentRepository } from './ApiShipmentRepository';
import { ApiTripRepository } from './ApiTripRepository';
import { mobileApi } from './apiClient';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));
jest.mock('./apiClient', () => ({
  mobileApi: { get: jest.fn(), post: jest.fn() },
  generateIdempotencyKey: jest.fn(),
}));
const get = mobileApi.get as jest.Mock;
const origin = {
  locationName: 'Mumbai Warehouse',
  city: 'mumbai',
  address: 'Gate 2, Market Road',
  pincode: '400001',
  latitude: 19.07,
  longitude: 72.87,
};
const destination = {
  locationName: 'APMC Market',
  city: 'navi mumbai',
  address: 'Gate 3, APMC Market',
};
const trip = {
  id: 'trip-1',
  status: 'ACKNOWLEDGED',
  stops: [
    { kind: 'PICKUP', address: { city: 'Delhi' } },
    { kind: 'DROP', address: { city: 'Jaipur' } },
  ],
  consignments: [{ id: 'cargo-1', origin, destination, status: 'ASSIGNED' }],
  events: [],
  assignments: [],
};
beforeEach(() => {
  jest.resetAllMocks();
  get.mockImplementation(async (path: string) => {
    if (path.endsWith('/assignments')) return [{ trip_id: trip.id }];
    if (path === '/api/v1/driver/trips') return [trip];
    if (path.endsWith('/dashboard'))
      return {
        driver: { id: 'driver-1' },
        activeAssignment: { trip_id: trip.id },
      };
    if (path === '/api/v1/trips/trip-1') return trip;
    throw new Error(path);
  });
});
it('preserves booking address, PIN and coordinates, including legacy aliases', () => {
  expect(mapStopAddress(origin)).toMatchObject({
    name: origin.locationName,
    addressLine: origin.address,
    pincode: '400001',
    latitude: 19.07,
    longitude: 72.87,
  });
  expect(
    mapStopAddress(
      { name: 'Old gate', line1: 'Old road', postalCode: '400002' },
      { latitude: 0, longitude: 0 },
    ),
  ).toMatchObject({
    name: 'Old gate',
    addressLine: 'Old road',
    pincode: '400002',
    latitude: 0,
    longitude: 0,
  });
  expect(mapStopAddress({ latitude: 19 })).toMatchObject({
    name: 'Address unavailable',
    latitude: undefined,
    longitude: undefined,
  });
});
it('uses booked Mumbai endpoints despite previously persisted demo route stops in shipment and trip reads', async () => {
  const shipments = await new ApiShipmentRepository().getAssignedShipments();
  expect(shipments.success).toBe(true);
  if (shipments.success)
    expect(shipments.data[0]).toMatchObject({
      origin: { city: 'mumbai', name: 'Mumbai Warehouse' },
      destination: { city: 'navi mumbai', name: 'APMC Market' },
    });
  const result = await new ApiTripRepository().getTripById('trip-1');
  expect(result.success).toBe(true);
  if (result.success)
    expect(result.data).toMatchObject({
      origin: { city: 'mumbai', latitude: 19.07 },
      destination: { city: 'navi mumbai' },
    });
});
it('keeps each pooled shipment address distinct and retains planned trip stop order', async () => {
  const pooled = {
    ...trip,
    stops: [
      { sequence: 2, address: destination },
      { sequence: 0, address: origin },
    ],
    consignments: [
      ...trip.consignments,
      {
        id: 'cargo-2',
        origin: { city: 'thane' },
        destination: { city: 'pune' },
      },
    ],
  };
  expect(tripEndpointStops(pooled)).toMatchObject({
    origin: { address: origin },
    destination: { address: destination },
  });
  get.mockImplementation(async (path: string) =>
    path.endsWith('/assignments')
      ? []
      : path === '/api/v1/driver/trips'
        ? [pooled]
        : pooled,
  );
  const result = await new ApiShipmentRepository().getAssignedShipments();
  if (!result.success) throw new Error(result.error.message);
  expect(result.data.map((s) => [s.origin.city, s.destination.city])).toEqual([
    ['mumbai', 'navi mumbai'],
    ['thane', 'pune'],
  ]);
});

it('does not combine coordinates from different address sources', () => {
  expect(
    mapStopAddress({ latitude: 19 }, { latitude: 28, longitude: 77 }).latitude,
  ).toBeUndefined();
  expect(
    mapStopAddress({ latitude: 19 }, { latitude: 28, longitude: 77 }).longitude,
  ).toBeUndefined();
});
it('preserves real legacy trip endpoint fields when no booking or stops exist', () => {
  const stops = tripEndpointStops({
    origin_city: 'mumbai',
    origin_address: 'Pickup gate',
    destination_city: 'navi mumbai',
    destination_hub_name: 'APMC Market',
  });
  expect(mapStopAddress(stops.origin.address)).toMatchObject({
    city: 'mumbai',
    addressLine: 'Pickup gate',
  });
  expect(mapStopAddress(stops.destination.address)).toMatchObject({
    city: 'navi mumbai',
    name: 'APMC Market',
  });
});
