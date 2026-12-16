import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/api/client/httpClient';
import { ApiVehicleRepository } from '@/api/repositories/apiVehicle.repository';

const vehicleId = '550e8400-e29b-41d4-a716-446655440000';

describe('connected vehicle updates', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the confirmed server record instead of requested or local fields', async () => {
    vi.spyOn(httpClient, 'patch').mockResolvedValue({
      id: vehicleId,
      registration_number: 'OD-02-AB-4471',
      body_type: 'CLOSED_CONTAINER',
      payload_kg: 19000,
      volume_m3: 58,
      status: 'AVAILABLE',
    });
    const result = await new ApiVehicleRepository().update(vehicleId, {
      bodyType: 'OPEN' as never,
      registrationNumber: 'OD-02-AB-4471',
    });
    expect(result.registrationNumber).toBe('OD-02-AB-4471');
    expect(result.bodyType).toBe('CLOSED_CONTAINER');
  });

  it('surfaces API failures and unsupported local-only changes', async () => {
    const repository = new ApiVehicleRepository();
    vi.spyOn(httpClient, 'patch').mockRejectedValue(
      new Error('vehicle update failed'),
    );
    await expect(
      repository.update(vehicleId, { bodyType: 'OPEN' as never }),
    ).rejects.toThrow('vehicle update failed');
    await expect(
      repository.update(vehicleId, { associatedDriverId: 'driver-1' }),
    ).rejects.toThrow('unavailable in connected mode');
  });
});

it('persists reference and canonical body/fuel codes on create and patch without rounded small-vehicle capacity', async () => {
  const row = {
    id: vehicleId,
    registration_number: 'MH01AB1234',
    owner_business_id: 'fleet',
    body_type: 'Cargo cycle',
    body_type_code: 'TWO_WHEELER',
    fuel_type: 'MANUAL',
    vehicle_model_id: 'model',
    payload_kg: 70,
    volume_m3: 0.4,
    status: 'AVAILABLE',
  };
  const post = vi.spyOn(httpClient, 'post').mockResolvedValue(row),
    patch = vi.spyOn(httpClient, 'patch').mockResolvedValue(row);
  const repo = new ApiVehicleRepository();
  const created = await repo.create({
    ownerBusinessId: 'fleet',
    registrationNumber: 'MH01AB1234',
    bodyType: 'Cargo cycle',
    bodyTypeCode: 'TWO_WHEELER',
    fuelType: 'MANUAL',
    vehicleModelId: 'model',
    maxCargoLengthM: 1.2,
    capacity: {
      payloadKg: 70,
      payloadTonnes: 0.07,
      volumeM3: 0.4,
      packageCapacity: 8,
    },
  });
  expect(post).toHaveBeenCalledWith(
    '/api/v1/vehicles',
    expect.objectContaining({
      vehicleModelId: 'model',
      bodyTypeCode: 'TWO_WHEELER',
      fuelType: 'MANUAL',
      payloadKg: 70,
      volumeM3: 0.4,
    }),
  );
  expect(created.capacity.payloadTonnes).toBe(0.07);
  expect(created.vehicleModelId).toBe('model');
  expect(created.fuelType).toBe('MANUAL');
  await repo.update(vehicleId, {
    vehicleModelId: null,
    bodyTypeCode: null,
    fuelType: null,
  });
  expect(patch).toHaveBeenCalledWith(`/api/v1/vehicles/${vehicleId}`, {
    vehicleModelId: null,
    bodyTypeCode: null,
    fuelType: null,
  });
  vi.restoreAllMocks();
});

it('persists explicit cargo length on create/update and preserves missing legacy length as unknown', async () => {
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue('fleet');
  const row = {
    id: vehicleId,
    registration_number: 'MH01AB1234',
    owner_business_id: 'fleet',
    body_type: 'CLOSED',
    payload_kg: 19000,
    volume_m3: 58,
    status: 'AVAILABLE',
    max_cargo_length_m: '5.50',
  };
  const post = vi.spyOn(httpClient, 'post').mockResolvedValue(row);
  const patch = vi
    .spyOn(httpClient, 'patch')
    .mockResolvedValue({ ...row, max_cargo_length_m: '6.25' });
  const repo = new ApiVehicleRepository();
  const result = await repo.create({
    ownerBusinessId: 'fleet',
    registrationNumber: 'MH01AB1234',
    maxCargoLengthM: 5.5,
  });
  expect(post).toHaveBeenCalledWith(
    '/api/v1/vehicles',
    expect.objectContaining({ maxCargoLengthM: 5.5 }),
  );
  expect(result.maxCargoLengthM).toBe(5.5);
  expect(
    (await repo.update(vehicleId, { maxCargoLengthM: 6.25 })).maxCargoLengthM,
  ).toBe(6.25);
  expect(patch).toHaveBeenCalledWith(`/api/v1/vehicles/${vehicleId}`, {
    maxCargoLengthM: 6.25,
  });
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    ...row,
    max_cargo_length_m: null,
  });
  expect((await repo.getById(vehicleId))?.maxCargoLengthM).toBeNull();
  await expect(
    repo.create({ ownerBusinessId: 'fleet', registrationNumber: 'MH01AB1234' }),
  ).rejects.toThrow('Declare actual usable cargo length');
  vi.restoreAllMocks();
});
