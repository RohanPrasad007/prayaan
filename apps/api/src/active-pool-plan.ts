import { allocateMinor } from './domain.js';
import { assertRoadRouteGeometryBudget } from './route-geometry.js';
import { ApiError } from './errors.js';
import { assertVehicleFitsCargo } from './vehicle-fit.js';
import type { RoadRoute } from './road-routing.js';
import { addressCoordinate, roadRoute } from './road-routing.js';

export type PoolCargo = {
  id: string;
  origin: Record<string, unknown>;
  destination: Record<string, unknown>;
  weight_kg: string | number | null;
  volume_m3: string | number | null;
  package_equivalent: string | number | null;
  package_count: number | null;
  packing_version: number | null;
  is_hazmat: boolean;
  requires_refrigeration: boolean;
  required_body_type: string | null;
  max_package_length_m: string | number | null;
};
export type PoolVehicle = Parameters<typeof assertVehicleFitsCargo>[0] & {
  payload_kg: string | number;
  volume_m3: string | number;
  package_capacity: string | number;
};
export function checkPoolCapacity(
  vehicle: PoolVehicle,
  a: PoolCargo,
  b: PoolCargo,
) {
  for (const cargo of [a, b]) {
    if (
      !cargo.packing_version ||
      ![cargo.weight_kg, cargo.volume_m3, cargo.package_count].every(
        (x) => x !== null && Number.isFinite(Number(x)) && Number(x) > 0,
      )
    )
      throw new ApiError(
        409,
        'PACKING_REQUIRED',
        'Both loads need declared positive weight, volume and package count',
      );
    if (cargo.is_hazmat)
      throw new ApiError(
        409,
        'POOL_COMPATIBILITY_REVIEW',
        'Hazardous cargo is excluded from the pooling pilot',
      );
    assertVehicleFitsCargo(vehicle, cargo);
  }
  if (a.requires_refrigeration !== b.requires_refrigeration)
    throw new ApiError(
      409,
      'POOL_COMPATIBILITY_REVIEW',
      'Mixed temperature requirements are excluded from the pilot',
    );
  const weightKg = Number(a.weight_kg) + Number(b.weight_kg),
    volumeM3 = Number(a.volume_m3) + Number(b.volume_m3);
  const packageEquivalent =
    a.package_equivalent !== null && b.package_equivalent !== null
      ? Number(a.package_equivalent) + Number(b.package_equivalent)
      : null;
  if (
    weightKg > Number(vehicle.payload_kg) ||
    volumeM3 > Number(vehicle.volume_m3) ||
    (packageEquivalent !== null &&
      packageEquivalent > Number(vehicle.package_capacity))
  )
    throw new ApiError(
      409,
      'CAPACITY_EXCEEDED',
      'Overlapping cargo exceeds weight, volume or standardized package capacity',
    );
  return {
    weightKg,
    volumeM3,
    packageEquivalent,
    remainingWeightKg: Number(vehicle.payload_kg) - weightKg,
    remainingVolumeM3: Number(vehicle.volume_m3) - volumeM3,
    physicalFitReviewRequired: true,
  };
}
export function assertFreshPoolPosition(
  position:
    { captured_at: string | Date; accuracy_m: string | number } | undefined,
  now = Date.now(),
) {
  const age = position
    ? now - new Date(position.captured_at).getTime()
    : Infinity;
  if (
    !position ||
    !Number.isFinite(age) ||
    age < -120000 ||
    age > 600000 ||
    position.accuracy_m == null ||
    String(position.accuracy_m).trim() === '' ||
    !Number.isFinite(Number(position.accuracy_m)) ||
    Number(position.accuracy_m) < 0 ||
    Number(position.accuracy_m) > 200
  )
    throw new ApiError(
      409,
      'FRESH_LOCATION_REQUIRED',
      'Refresh driver GPS: matching needs a fix within 10 minutes and accuracy within 200 m',
    );
}
export type ActivePoolPlan = {
  dropIds: string[];
  legs: RoadRoute[];
  remainingLegs: RoadRoute[];
  distanceM: number;
  durationSeconds: number;
  extraDistanceM: number;
  extraDurationSeconds: number;
  stops: { kind: 'PICKUP' | 'DROP'; address: Record<string, unknown> }[];
  legCargo: string[][];
  truckSafe: false;
};
/** Pickup B next; choose the fastest drop order that meets all reviewed limits. */
export async function planActivePool(
  a: PoolCargo,
  b: PoolCargo,
  position: Record<string, unknown>,
  lookup: typeof roadRoute = roadRoute,
  validate?: (plan: ActivePoolPlan) => void,
): Promise<ActivePoolPlan> {
  const gps = addressCoordinate(position),
    pickup = addressCoordinate(b.origin),
    dropA = addressCoordinate(a.destination),
    dropB = addressCoordinate(b.destination),
    originA = addressCoordinate(a.origin);
  if (!gps || !pickup || !dropA || !dropB || !originA)
    throw new ApiError(
      409,
      'ROUTE_PIN_REQUIRED',
      'Both booked gates and current GPS need coordinates',
    );
  const leg = async (from: typeof gps, to: typeof gps): Promise<RoadRoute> => {
    let result: RoadRoute | null = null;
    try {
      result = await lookup(from!, to!, { requireGeometry: true });
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code.startsWith('ROUTING_') ||
          error.code.startsWith('ROUTE_GEOMETRY_'))
      )
        throw error;
      /* explicit unavailable below */
    }
    if (!result?.geometry)
      throw new ApiError(
        503,
        'ROUTE_UNAVAILABLE',
        'A verified road geometry is unavailable; no load was claimed',
      );
    return result;
  };
  // Directed routes matter: reverse travel is never assumed equal.
  // Keep provider requests sequential: Geoapify's shared free-tier budget is
  // four requests/second. Seven parallel legs deterministically lose routes.
  const baseline = await leg(gps, dropA);
  const toPickup = await leg(gps, pickup);
  const pickupA = await leg(pickup, dropA);
  const pickupB = await leg(pickup, dropB);
  const aB = await leg(dropA, dropB);
  const bA = await leg(dropB, dropA);
  const originPickup = await leg(originA, pickup);
  const candidates = [
    {
      drops: [a, b],
      remaining: [toPickup, pickupA, aB],
      stored: [originPickup, pickupA, aB],
    },
    {
      drops: [b, a],
      remaining: [toPickup, pickupB, bA],
      stored: [originPickup, pickupB, bA],
    },
  ];
  const sum = (legs: RoadRoute[], key: 'distanceM' | 'durationSeconds') =>
    legs.reduce((total, x) => total + x[key], 0);
  candidates.sort(
    (x, y) =>
      sum(x.remaining, 'durationSeconds') - sum(y.remaining, 'durationSeconds'),
  );
  let firstError: ApiError | undefined;
  for (const selected of candidates) {
    const distanceM = sum(selected.remaining, 'distanceM'),
      durationSeconds = sum(selected.remaining, 'durationSeconds');
    const plan: ActivePoolPlan = {
      dropIds: selected.drops.map((x) => x.id),
      legs: selected.stored,
      remainingLegs: selected.remaining,
      distanceM,
      durationSeconds,
      extraDistanceM: Math.max(0, distanceM - baseline.distanceM),
      extraDurationSeconds: Math.max(
        0,
        durationSeconds - baseline.durationSeconds,
      ),
      stops: [
        { kind: 'PICKUP' as const, address: a.origin },
        { kind: 'PICKUP' as const, address: b.origin },
        ...selected.drops.map((c) => ({
          kind: 'DROP' as const,
          address: c.destination,
        })),
      ],
      legCargo: [[a.id], [a.id, b.id], [selected.drops[1]!.id]],
      truckSafe: false,
    };
    try {
      assertRoadRouteGeometryBudget(plan.legs);
      assertRoadRouteGeometryBudget(plan.remainingLegs);
      validate?.(plan);
      return plan;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      firstError ??= error;
    }
  }
  throw (
    firstError ??
    new ApiError(
      409,
      'NO_FEASIBLE_POOL_ROUTE',
      'Neither drop order fits the reviewed route limits',
    )
  );
}

/** Allocate each already accepted fixed price exactly once, without repricing. */
export function allocatePoolFreight(
  legs: readonly { distanceM: number }[],
  legCargo: readonly (readonly string[])[],
  quotes: readonly { consignmentId: string; amountMinor: string }[],
) {
  const shares = legs.map(() => new Map<string, bigint>());
  for (const quote of quotes) {
    const indices = legCargo.flatMap((ids, index) =>
      ids.includes(quote.consignmentId) ? [index] : [],
    );
    if (!indices.length)
      throw new ApiError(
        409,
        'INVALID_ROUTE',
        'Accepted cargo has no route leg',
      );
    const amounts = allocateMinor(
      BigInt(quote.amountMinor),
      indices.map((index) => legs[index]!.distanceM),
    );
    for (const [i, index] of indices.entries())
      shares[index]!.set(quote.consignmentId, amounts[i]!);
  }
  return shares.map((items) => ({
    costMinor: [...items.values()].reduce((a, b) => a + b, 0n).toString(),
    allocations: Object.fromEntries(
      [...items].map(([id, amount]) => [id, amount.toString()]),
    ),
  }));
}
