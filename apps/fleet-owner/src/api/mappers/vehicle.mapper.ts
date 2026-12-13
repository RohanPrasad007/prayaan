import { Vehicle, VehicleBodyType } from '@/models';
import { StatusReconciler } from './statusReconciler';
import type { FleetVehicleRecord } from '@vt/api-contract';

interface LegacyVehicleCapacity {
  payloadKg?: number;
  payloadTonnes?: number;
  volumeM3?: number;
  packageCapacity?: number;
}

interface LegacyVehicleFields {
  specificationEditLocked?: boolean;
  missingLengthCompletionAvailable?: boolean;
  registrationNumber?: string;
  ownerBusinessId?: string;
  bodyType?: string;
  category_name?: string;
  categoryName?: string;
  make_model?: string;
  makeModel?: string;
  year_of_manufacture?: number;
  yearOfManufacture?: number;
  payload_capacity_kg?: string | number;
  volumetric_capacity_m3?: string | number;
  capacity?: LegacyVehicleCapacity;
  associated_driver_id?: string | null;
  associatedDriverId?: string | null;
  associated_driver_name?: string | null;
  associatedDriverName?: string | null;
  verificationStatus?: string;
  createdAt?: string;
}

type VehicleSourceRow = FleetVehicleRecord & LegacyVehicleFields;

export interface VehiclePersistenceRow {
  id?: string;
  public_ref?: string;
  registration_number?: string;
  owner_business_id?: string;
  body_type?: VehicleBodyType;
  payload_capacity_kg?: number;
  volumetric_capacity_m3?: number;
  package_capacity?: number;
  status?: string;
  verification_status?: string;
  make_model?: string;
  associated_driver_id?: string | null;
}

export function mapVehicleFromDb(record: FleetVehicleRecord): Vehicle {
  const row = record as VehicleSourceRow;
  const payloadKg = Number(
    row.payload_kg ?? row.payload_capacity_kg ?? row.capacity?.payloadKg ?? 0,
  );
  const payloadTonnes = Number(row.capacity?.payloadTonnes ?? payloadKg / 1000);
  const volumeM3 = Number(
    row.volumetric_capacity_m3 ?? row.volume_m3 ?? row.capacity?.volumeM3 ?? 0,
  );
  const packageCapacity = row.package_capacity
    ? Number(row.package_capacity)
    : undefined;

  return {
    id: row.id || row.registration_number,
    publicRef: row.public_ref || `VEH-${String(row.id || '').slice(-3)}`,
    registrationNumber: (
      row.registration_number ||
      row.registrationNumber ||
      ''
    ).toUpperCase(),
    ownerBusinessId: row.owner_business_id || row.ownerBusinessId || '',
    specificationEditLocked:
      typeof row.specificationEditLocked === 'boolean'
        ? row.specificationEditLocked
        : undefined,
    missingLengthCompletionAvailable:
      typeof row.missingLengthCompletionAvailable === 'boolean'
        ? row.missingLengthCompletionAvailable
        : undefined,
    bodyType: (row.body_type ||
      row.bodyType ||
      'CLOSED_CONTAINER') as VehicleBodyType,
    vehicleModelId: row.vehicle_model_id,
    maxCargoLengthM:
      row.max_cargo_length_m != null &&
      Number.isFinite(Number(row.max_cargo_length_m)) &&
      Number(row.max_cargo_length_m) > 0
        ? Number(row.max_cargo_length_m)
        : null,
    bodyTypeCode: row.body_type_code as Vehicle['bodyTypeCode'],
    fuelType: row.fuel_type as Vehicle['fuelType'],
    categoryName:
      row.category_name ||
      row.categoryName ||
      `${payloadTonnes}t · ${row.body_type || 'closed'}`,
    makeModel: row.make_model || row.makeModel || 'Commercial Carrier',
    yearOfManufacture: row.year_of_manufacture || row.yearOfManufacture,
    capacity: {
      payloadKg,
      payloadTonnes,
      volumeM3,
      packageCapacity,
    },
    status: StatusReconciler.reconcileVehicleStatus(row.status),
    verificationStatus: StatusReconciler.reconcileVehicleVerification(
      row.verification_status || row.verificationStatus,
    ),
    associatedDriverId: row.associated_driver_id || row.associatedDriverId,
    associatedDriverName:
      row.associated_driver_name || row.associatedDriverName,
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

export function mapVehicleToDb(veh: Partial<Vehicle>): VehiclePersistenceRow {
  return {
    id: veh.id,
    public_ref: veh.publicRef,
    registration_number: veh.registrationNumber?.toUpperCase(),
    owner_business_id: veh.ownerBusinessId,
    body_type: veh.bodyType,
    payload_capacity_kg: veh.capacity?.payloadKg,
    volumetric_capacity_m3: veh.capacity?.volumeM3,
    package_capacity: veh.capacity?.packageCapacity,
    status: veh.status,
    verification_status: veh.verificationStatus,
    make_model: veh.makeModel,
    associated_driver_id: veh.associatedDriverId,
  };
}
