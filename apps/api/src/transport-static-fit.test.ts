import { expect, it } from 'vitest';
import { previewTransportVehicleFit } from './transport-static-fit.js';

const cargo = {
  packing_version: 1,
  version: 3,
  weight_kg: '240',
  volume_m3: '4.8',
  required_body_type: null,
  requires_refrigeration: false,
  is_hazmat: false,
  max_package_length_m: null,
};
const vehicle = {
  id: 'vehicle-a',
  status: 'AVAILABLE',
  body_type: 'CLOSED',
  body_type_code: null,
  refrigerated: false,
  hazmat_permitted: false,
  max_cargo_length_m: null,
  payload_kg: '500',
  volume_m3: '5',
  manual_review_ready: true,
  verification_status: 'VERIFIED',
  reserved_in_window: null,
  planned_window_conflict: null,
  held_in_window: null,
};

it('leaves an otherwise fitting vehicle advisory until physical and schedule review', () => {
  expect(previewTransportVehicleFit(cargo, vehicle)).toEqual({
    vehicleId: 'vehicle-a',
    cargoVersion: 3,
    packingVersion: 1,
    staticChecksPassed: true,
    reasons: [],
    windowAssessment: 'NOT_CHECKED',
    physicalFitReviewRequired: true,
    scheduleAndReservationReviewRequired: true,
    binding: false,
  });
});

it('distinguishes missing seller declaration from payload and volume failures', () => {
  const preview = previewTransportVehicleFit(
    { ...cargo, packing_version: null, weight_kg: '600', volume_m3: '5.1' },
    vehicle,
  );
  expect(preview.staticChecksPassed).toBe(false);
  expect(preview.reasons).toEqual([
    'PACKING_DECLARATION_REQUIRED',
    'PAYLOAD_EXCEEDED',
    'VOLUME_EXCEEDED',
  ]);
});

it('rejects vehicle state, manual review and body incompatibility without claiming fit', () => {
  const preview = previewTransportVehicleFit(
    { ...cargo, required_body_type: 'FLATBED' },
    { ...vehicle, status: 'SUSPENDED', manual_review_ready: false },
  );
  expect(preview.reasons).toEqual([
    'VEHICLE_NOT_AVAILABLE',
    'VEHICLE_DOCUMENT_REVIEW_REQUIRED',
    'VEHICLE_INCOMPATIBLE',
  ]);
  expect(preview.binding).toBe(false);
});

it('rejects a previously approved vehicle whose document reviews are no longer current', () => {
  const preview = previewTransportVehicleFit(cargo, {
    ...vehicle,
    manual_review_ready: false,
    verification_status: 'VERIFIED',
  });
  expect(preview.reasons).toEqual(['VEHICLE_DOCUMENT_REVIEW_REQUIRED']);
  expect(preview.staticChecksPassed).toBe(false);
});

it('reports recorded overlap but never treats a read as a reservation', () => {
  const conflict = previewTransportVehicleFit(cargo, {
    ...vehicle,
    reserved_in_window: true,
    planned_window_conflict: false,
    held_in_window: false,
  });
  expect(conflict.staticChecksPassed).toBe(true);
  expect(conflict.windowAssessment).toBe('RECORDED_CONFLICT');
  expect(conflict.binding).toBe(false);
  expect(
    previewTransportVehicleFit(cargo, {
      ...vehicle,
      reserved_in_window: false,
      planned_window_conflict: false,
      held_in_window: false,
    }).windowAssessment,
  ).toBe('NO_RECORDED_CONFLICT');
  expect(
    previewTransportVehicleFit(cargo, {
      ...vehicle,
      reserved_in_window: false,
      planned_window_conflict: false,
      held_in_window: true,
    }).windowAssessment,
  ).toBe('RECORDED_CONFLICT');
});

it('requires explicit entity approval even when a document-only readiness projection is positive', () => {
  const result = previewTransportVehicleFit(cargo, {
    ...vehicle,
    verification_status: 'MANUAL_REVIEW',
  });
  expect(result.reasons).toContain('VEHICLE_DOCUMENT_REVIEW_REQUIRED');
  expect(result.staticChecksPassed).toBe(false);
});

it('explains a missing vehicle length before dispatch rather than treating it as too short', () => {
  const result = previewTransportVehicleFit(
    { ...cargo, max_package_length_m: 0.8 },
    vehicle,
  );
  expect(result.staticChecksPassed).toBe(false);
  expect(result.reasons).toContain('VEHICLE_CARGO_LENGTH_REQUIRED');
  expect(
    previewTransportVehicleFit(
      { ...cargo, max_package_length_m: 0.8 },
      { ...vehicle, max_cargo_length_m: 0.8 },
    ).staticChecksPassed,
  ).toBe(true);
});
