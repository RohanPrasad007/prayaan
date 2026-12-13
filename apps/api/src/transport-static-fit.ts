import { ApiError } from './errors.js';
import { assertVehicleFitsCargo } from './vehicle-fit.js';

export const VEHICLE_FIT_PREVIEW_SQL = `select v.*,app.manual_vehicle_ready(v.id) as manual_review_ready,
       case when $2::timestamptz is null then null else exists (
         select 1 from app.resource_reservations rr
         where rr.resource_kind='VEHICLE' and rr.resource_id=v.id and rr.active
           and rr.during && tstzrange($2::timestamptz,$3::timestamptz,'[)')
       ) end as reserved_in_window,
       case when $2::timestamptz is null then null else exists (
         select 1 from app.trips t where t.planned_vehicle_id=v.id and t.status='PLANNED'
           and tstzrange(t.planned_start_at,t.planned_end_at,'[)') &&
             tstzrange($2::timestamptz,$3::timestamptz,'[)')
       ) end as planned_window_conflict,
       case when $2::timestamptz is null then null else exists (
         select 1 from app.vehicle_capacity_holds h
         where h.vehicle_id=v.id and h.status='ACTIVE' and h.expires_at>now()
           and h.during && tstzrange($2::timestamptz,$3::timestamptz,'[)')
       ) end as held_in_window
     from app.vehicles v where v.owner_business_id=$1 and v.archived_at is null
     order by v.created_at desc limit 100`;

type Cargo = {
  packing_version: number | null;
  version: number;
  weight_kg: string | number | null;
  volume_m3: string | number | null;
  required_body_type: string | null;
  requires_refrigeration: boolean;
  is_hazmat: boolean;
  max_package_length_m: string | number | null;
};

type Vehicle = {
  id: string;
  status: string;
  body_type: string;
  body_type_code: string | null;
  refrigerated: boolean;
  hazmat_permitted: boolean;
  max_cargo_length_m: string | number | null;
  payload_kg: string | number;
  volume_m3: string | number;
  manual_review_ready: boolean;
  verification_status: string;
  reserved_in_window: boolean | null;
  planned_window_conflict: boolean | null;
  held_in_window: boolean | null;
};

/** Static planning evidence only; availability and physical fit need a later binding review. */
export function previewTransportVehicleFit(cargo: Cargo, vehicle: Vehicle) {
  const reasons: string[] = [];
  if (!cargo.packing_version) reasons.push('PACKING_DECLARATION_REQUIRED');
  if (cargo.weight_kg === null || cargo.volume_m3 === null)
    reasons.push('CARGO_MEASUREMENTS_REQUIRED');
  if (vehicle.status !== 'AVAILABLE') reasons.push('VEHICLE_NOT_AVAILABLE');
  if (
    !vehicle.manual_review_ready ||
    vehicle.verification_status !== 'VERIFIED'
  )
    reasons.push('VEHICLE_DOCUMENT_REVIEW_REQUIRED');
  if (
    cargo.weight_kg !== null &&
    Number(cargo.weight_kg) > Number(vehicle.payload_kg)
  )
    reasons.push('PAYLOAD_EXCEEDED');
  if (
    cargo.volume_m3 !== null &&
    Number(cargo.volume_m3) > Number(vehicle.volume_m3)
  )
    reasons.push('VOLUME_EXCEEDED');
  try {
    assertVehicleFitsCargo(vehicle, cargo);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    reasons.push(
      error.code === 'VEHICLE_CARGO_LENGTH_REQUIRED'
        ? error.code
        : 'VEHICLE_INCOMPATIBLE',
    );
  }
  return {
    vehicleId: vehicle.id,
    cargoVersion: cargo.version,
    packingVersion: cargo.packing_version,
    staticChecksPassed: reasons.length === 0,
    reasons,
    windowAssessment:
      vehicle.reserved_in_window === null
        ? 'NOT_CHECKED'
        : vehicle.reserved_in_window ||
            vehicle.planned_window_conflict ||
            vehicle.held_in_window
          ? 'RECORDED_CONFLICT'
          : 'NO_RECORDED_CONFLICT',
    physicalFitReviewRequired: true,
    scheduleAndReservationReviewRequired: true,
    binding: false,
  };
}
