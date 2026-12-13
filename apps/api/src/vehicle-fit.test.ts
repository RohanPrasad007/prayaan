import { expect, it } from 'vitest';
import { assertVehicleFitsCargo } from './vehicle-fit.js';

const vehicle = {
  body_type: 'Closed container',
  refrigerated: false,
  hazmat_permitted: false,
  max_cargo_length_m: '5.50',
};
const ordinary = {
  required_body_type: null,
  requires_refrigeration: false,
  is_hazmat: false,
  max_package_length_m: null,
};

it('accepts ordinary cargo and rejects each unmet handling requirement', () => {
  expect(() => assertVehicleFitsCargo(vehicle, ordinary)).not.toThrow();
  for (const cargo of [
    { ...ordinary, required_body_type: 'Open trailer' },
    { ...ordinary, requires_refrigeration: true },
    { ...ordinary, is_hazmat: true },
    { ...ordinary, max_package_length_m: 6 },
  ]) {
    expect(() => assertVehicleFitsCargo(vehicle, cargo)).toThrowError(
      expect.objectContaining({ code: 'VEHICLE_INCOMPATIBLE' }),
    );
  }
  expect(() =>
    assertVehicleFitsCargo(
      {
        ...vehicle,
        refrigerated: true,
        hazmat_permitted: true,
        max_cargo_length_m: 6,
      },
      {
        ...ordinary,
        required_body_type: 'CLOSED CONTAINER',
        requires_refrigeration: true,
        is_hazmat: true,
        max_package_length_m: 6,
      },
    ),
  ).not.toThrow();
});

it('uses the canonical specialized body code when the vehicle declares one', () => {
  expect(() =>
    assertVehicleFitsCargo(
      { ...vehicle, body_type: 'Custom tanker', body_type_code: 'TANKER' },
      { ...ordinary, required_body_type: 'TANKER' },
    ),
  ).not.toThrow();
  expect(() =>
    assertVehicleFitsCargo(
      { ...vehicle, body_type: 'Custom tanker', body_type_code: 'TANKER' },
      { ...ordinary, required_body_type: 'TIPPER' },
    ),
  ).toThrowError(expect.objectContaining({ code: 'VEHICLE_INCOMPATIBLE' }));
});

it.each([null, undefined, 'NaN', 0, -1])(
  'requires an actual vehicle length when cargo length is known: %s',
  (limit) => {
    expect(() =>
      assertVehicleFitsCargo(
        { ...vehicle, max_cargo_length_m: limit as never },
        { ...ordinary, max_package_length_m: 0.8 },
      ),
    ).toThrowError(
      expect.objectContaining({
        code: 'VEHICLE_CARGO_LENGTH_REQUIRED',
        field: 'maxCargoLengthM',
      }),
    );
  },
);
it.each([0.8, 5.5])(
  'accepts an exactly fitting or longer declared cargo area: %s',
  (limit) => {
    expect(() =>
      assertVehicleFitsCargo(
        { ...vehicle, max_cargo_length_m: limit },
        { ...ordinary, max_package_length_m: 0.8 },
      ),
    ).not.toThrow();
  },
);
it('distinguishes a measured short vehicle from a missing vehicle declaration', () => {
  expect(() =>
    assertVehicleFitsCargo(
      { ...vehicle, max_cargo_length_m: 0.7 },
      { ...ordinary, max_package_length_m: 0.8 },
    ),
  ).toThrowError(
    expect.objectContaining({
      code: 'VEHICLE_INCOMPATIBLE',
      field: 'maxPackageLengthM',
    }),
  );
});
