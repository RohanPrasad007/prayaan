import { ApiError } from './errors.js';

/** Canonical consignment alias c; derive from its booked packing snapshot, never a live listing.
 * PostgreSQL greatest preserves a stricter explicit requirement and ignores nulls. */
export const EFFECTIVE_PACKAGE_LENGTH_SQL = `greatest(c.max_package_length_m,
  (select max(greatest((line->>'lengthMm')::numeric,
    (line->>'widthMm')::numeric,(line->>'heightMm')::numeric))/1000
   from app.consignment_packing_versions pv
   cross join lateral jsonb_array_elements(pv.lines) line
   where pv.consignment_id=c.id and pv.version=c.packing_version))`;

type Vehicle = {
  body_type: string;
  body_type_code?: string | null;
  refrigerated: boolean;
  hazmat_permitted: boolean;
  max_cargo_length_m: string | number | null;
};

function bodyCode(value: string): string {
  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');
  return normalized === 'OPEN_FLATBED' ? 'FLATBED' : normalized;
}
type Cargo = {
  required_body_type: string | null;
  requires_refrigeration: boolean;
  is_hazmat: boolean;
  max_package_length_m: string | number | null;
};

export function assertVehicleFitsCargo(vehicle: Vehicle, cargo: Cargo): void {
  if (
    cargo.required_body_type &&
    bodyCode(cargo.required_body_type) !==
      bodyCode(vehicle.body_type_code ?? vehicle.body_type)
  ) {
    throw new ApiError(
      409,
      'VEHICLE_INCOMPATIBLE',
      'Vehicle body type does not meet cargo requirements',
    );
  }
  if (cargo.requires_refrigeration && !vehicle.refrigerated) {
    throw new ApiError(
      409,
      'VEHICLE_INCOMPATIBLE',
      'Cargo requires a refrigerated vehicle',
    );
  }
  if (cargo.is_hazmat && !vehicle.hazmat_permitted) {
    throw new ApiError(
      409,
      'VEHICLE_INCOMPATIBLE',
      'Vehicle is not declared for hazardous cargo',
    );
  }
  if (cargo.max_package_length_m != null) {
    const required = Number(cargo.max_package_length_m);
    const limit =
      vehicle.max_cargo_length_m == null
        ? NaN
        : Number(vehicle.max_cargo_length_m);
    if (!Number.isFinite(required) || required <= 0)
      throw new ApiError(
        409,
        'VEHICLE_INCOMPATIBLE',
        'The package length requirement is invalid; review the saved packing declaration',
      );
    if (!Number.isFinite(limit) || limit <= 0)
      throw new ApiError(
        409,
        'VEHICLE_CARGO_LENGTH_REQUIRED',
        `Fleet must declare the vehicle’s actual usable cargo length before carrying this package (${required} m). Fleet can edit an idle vehicle, or use Complete missing vehicle details before loading on an assigned trip. After loading/departure, use Fleet recovery/replanning.`,
        'maxCargoLengthM',
      );
    if (required > limit)
      throw new ApiError(
        409,
        'VEHICLE_INCOMPATIBLE',
        `The longest package (${required} m) exceeds the vehicle’s declared usable cargo length (${limit} m). Correct packing or ask Fleet to reassign/replan.`,
        'maxPackageLengthM',
      );
  }
}
