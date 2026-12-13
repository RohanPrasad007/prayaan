import { pickupNotBefore, scheduleTime } from './pickup-timing.js';
import { randomUUID, createHash } from 'node:crypto';
import type { SplitPlan, SplitDrop } from './split-delivery-store.js';
import { ApiError } from './errors.js';
import {
  allocatePoolFreight,
  type PoolCargo,
  type PoolVehicle,
} from './active-pool-plan.js';
import { assertVehicleFitsCargo } from './vehicle-fit.js';
import {
  addressCoordinate,
  roadRoute,
  type RoadRoute,
} from './road-routing.js';
import { assertRoadRouteGeometryBudget } from './route-geometry.js';
import { estimatedDurationSeconds, platformTariff } from './platform-tariff.js';

/** JSONB changes object-key order; identity checks must not depend on serialization order. */
export function poolFingerprint(value: unknown): string {
  const stable = (item: any): any =>
    Array.isArray(item)
      ? item.map(stable)
      : item && typeof item === 'object'
        ? Object.fromEntries(
            Object.keys(item)
              .sort()
              .map((key) => [key, stable(item[key])]),
          )
        : item;
  return createHash('sha256')
    .update(JSON.stringify(stable(JSON.parse(JSON.stringify(value)))))
    .digest('hex');
}

/** Explicit work bounds, independent of the number of previously completed pickups. */
export const POOL_SEARCH_BUDGET = {
  remainingStops: 12,
  directedLegs: 48,
} as const;
export type RemainingStop = {
  id: string;
  sequence: number;
  kind: 'PICKUP' | 'DROP' | 'WAYPOINT';
  address: Record<string, unknown>;
  pickupConsignmentIds: string[];
  dropConsignmentIds: string[];
  completed: boolean;
  splitDropId?: string;
  splitDrop?: SplitDrop & { consignmentId: string };
  partialDropConsignmentIds?: string[];
};
export type RemainingCargo = PoolCargo & {
  split_plan?: SplitPlan | null;
  is_cargo_ready?: boolean;
  target_pickup_at?: string | Date | null;
  pickup_timing_source?: string | null;
  scheduled_delivery_at?: string | Date | null;
};
export type RemainingPoolPlan = {
  stops: RemainingStop[];
  preservedStopCount: number;
  preservedLegCount: number;
  legs: RoadRoute[];
  remainingLegs: RoadRoute[];
  legCargo: string[][];
  distanceM: number;
  durationSeconds: number;
  extraDistanceM: number;
  extraDurationSeconds: number;
  dropIds: string[];
  deliveryEstimates: {
    consignmentId: string;
    estimatedDeliveryAt: string;
    conditionalOnReadiness: boolean;
  }[];
  readinessUncertain: boolean;
  capacity: {
    weightKg: number;
    volumeM3: number;
    remainingWeightKg: number;
    remainingVolumeM3: number;
    physicalFitReviewRequired: true;
  };
  truckSafe: false;
  policyVersion: 'REMAINING_ROUTE_V2';
};

export function completedPoolPrefix(
  stops: readonly RemainingStop[],
  allowFinished = false,
) {
  const first = stops.findIndex((s) => !s.completed);
  const length = first < 0 ? stops.length : first;
  if (
    !length ||
    (length === stops.length && !allowFinished) ||
    stops.slice(length).some((s) => s.completed)
  )
    throw new ApiError(
      409,
      'ROUTE_EXECUTION_CONFLICT',
      'A live route needs an evidenced completed prefix and pending stops. Refresh or ask Fleet to reconcile it.',
    );
  return length;
}

export function remainingOccupancy(
  stops: readonly RemainingStop[],
  onboard: readonly string[],
  cargo: readonly RemainingCargo[],
  vehicle: PoolVehicle,
) {
  if (
    ![vehicle.payload_kg, vehicle.volume_m3].every(
      (v) => Number.isFinite(Number(v)) && Number(v) > 0,
    )
  )
    throw new ApiError(
      409,
      'CAPACITY_EXCEEDED',
      'Positive vehicle weight and volume limits are required.',
    );
  const byId = new Map(cargo.map((c) => [c.id, c]));
  const aboard = new Set(onboard);
  const legCargo: string[][] = [];
  let maxWeight = 0,
    maxVolume = 0;
  for (const stop of stops) {
    const carried = [...aboard].sort();
    const items = carried.map((id) => {
      const c = byId.get(id);
      if (
        !c ||
        !c.packing_version ||
        (c.package_equivalent != null &&
          (!Number.isFinite(Number(c.package_equivalent)) ||
            Number(c.package_equivalent) < 0)) ||
        ![c.weight_kg, c.volume_m3, c.package_count].every(
          (v) => v != null && Number.isFinite(Number(v)) && Number(v) > 0,
        )
      )
        throw new ApiError(
          409,
          'PACKING_REQUIRED',
          'Every affected cargo needs valid saved packing.',
        );
      if (c.is_hazmat)
        throw new ApiError(
          409,
          'POOL_COMPATIBILITY_REVIEW',
          'Hazardous cargo requires a separately approved compatibility policy.',
        );
      assertVehicleFitsCargo(vehicle, c);
      return c;
    });
    if (new Set(items.map((c) => c.requires_refrigeration)).size > 1)
      throw new ApiError(
        409,
        'POOL_COMPATIBILITY_REVIEW',
        'Overlapping loads must have compatible temperature requirements.',
      );
    const weight = items.reduce((n, c) => n + Number(c.weight_kg), 0);
    const volume = items.reduce((n, c) => n + Number(c.volume_m3), 0);
    const equivalents = items.reduce(
      (n, c) =>
        n + (c.package_equivalent == null ? 0 : Number(c.package_equivalent)),
      0,
    );
    if (
      ![
        weight,
        volume,
        equivalents,
        Number(vehicle.payload_kg),
        Number(vehicle.volume_m3),
      ].every(Number.isFinite) ||
      weight > Number(vehicle.payload_kg) ||
      volume > Number(vehicle.volume_m3) ||
      (equivalents > 0 &&
        (vehicle.package_capacity == null ||
          !Number.isFinite(Number(vehicle.package_capacity)) ||
          equivalents > Number(vehicle.package_capacity)))
    )
      throw new ApiError(
        409,
        'CAPACITY_EXCEEDED',
        'A remaining leg exceeds the assigned vehicle capacity.',
      );
    maxWeight = Math.max(maxWeight, weight);
    maxVolume = Math.max(maxVolume, volume);
    legCargo.push(carried);
    for (const id of stop.partialDropConsignmentIds ?? []) {
      if (!aboard.has(id))
        throw new ApiError(
          409,
          'INVALID_ROUTE',
          'A partial drop cannot precede its parent pickup',
        );
    }
    for (const id of stop.dropConsignmentIds) {
      if (!aboard.delete(id))
        throw new ApiError(
          409,
          'INVALID_ROUTE',
          'A drop cannot precede its whole-consignment pickup.',
        );
    }
    for (const id of stop.pickupConsignmentIds) {
      if (!byId.has(id) || aboard.has(id))
        throw new ApiError(
          409,
          'INVALID_ROUTE',
          'A pickup must identify one not-yet-onboard consignment.',
        );
      aboard.add(id);
    }
  }
  if (aboard.size)
    throw new ApiError(
      409,
      'INVALID_ROUTE',
      'Remaining route must deliver every onboard consignment.',
    );
  return {
    legCargo,
    capacity: {
      weightKg: maxWeight,
      volumeM3: maxVolume,
      remainingWeightKg: Number(vehicle.payload_kg) - maxWeight,
      remainingVolumeM3: Number(vehicle.volume_m3) - maxVolume,
      physicalFitReviewRequired: true as const,
    },
  };
}

/** Exact pending identities only: booked addresses, physical history and split blocks cannot be rewritten. */
export function orderedRemainingStops(
  stops: readonly RemainingStop[],
  ids: readonly string[],
  lockedNext: boolean,
) {
  const prefix = completedPoolPrefix(stops, true),
    pending = stops.slice(prefix);
  if (
    ids.length !== pending.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !pending.some((s) => s.id === id))
  )
    throw new ApiError(
      409,
      'INVALID_STOP_ORDER',
      'Include every pending stop exactly once; completed and foreign stops cannot be edited.',
    );
  if (lockedNext && ids[0] !== pending[0]?.id)
    throw new ApiError(
      409,
      'CURRENT_STOP_LOCKED',
      'The begun current stop must remain first.',
    );
  const result = ids.map((id) => pending.find((s) => s.id === id)!);
  const groups = new Map<string, string[]>();
  for (const stop of pending)
    if (stop.splitDrop) {
      const key = stop.splitDrop.consignmentId;
      groups.set(key, [...(groups.get(key) ?? []), stop.id]);
    }
  for (const group of groups.values()) {
    const positions = group.map((id) => ids.indexOf(id));
    if (positions.some((p, i) => i > 0 && p !== positions[i - 1]! + 1))
      throw new ApiError(
        409,
        'SPLIT_STOP_ORDER_LOCKED',
        'Keep each approved split-delivery gate block contiguous and in its approved order.',
      );
  }
  return result;
}

/** Existing future order is retained; insert pickup before drop at every feasible pair of slots. */
export async function planRemainingPool(
  input: {
    stops: RemainingStop[];
    cargo: RemainingCargo[];
    incoming?: RemainingCargo;
    vehicle: PoolVehicle;
    position: Record<string, unknown>;
    lockedNext: boolean;
    pendingStopIds?: readonly string[];
    plannedEndAt: string | Date;
    now?: number;
  },
  lookup: typeof roadRoute = roadRoute,
): Promise<RemainingPoolPlan> {
  const prefix = completedPoolPrefix(input.stops, !input.incoming);
  const history = input.stops.slice(0, prefix);
  const pending = input.stops.slice(prefix);
  const onboard = new Set<string>();
  for (const s of history) {
    s.dropConsignmentIds.forEach((id) => onboard.delete(id));
    s.pickupConsignmentIds.forEach((id) => onboard.add(id));
  }
  if (
    pending.length +
      (input.incoming
        ? 1 + (input.incoming.split_plan?.drops.length ?? 1)
        : 0) >
    POOL_SEARCH_BUDGET.remainingStops
  )
    throw new ApiError(
      409,
      'POOL_PLANNING_LIMIT',
      `At most ${POOL_SEARCH_BUDGET.remainingStops} pending stops can be searched in one preview; complete stops before adding more.`,
    );
  const cargo = [...input.cargo, ...(input.incoming ? [input.incoming] : [])];
  const gps = addressCoordinate(input.position);
  if (!gps)
    throw new ApiError(
      409,
      'FRESH_LOCATION_REQUIRED',
      'Current Driver coordinates are required.',
    );
  const cache = new Map<string, RoadRoute>();
  const route = async (
    from: Record<string, unknown>,
    to: Record<string, unknown>,
  ) => {
    const a = addressCoordinate(from),
      b = addressCoordinate(to);
    if (!a || !b)
      throw new ApiError(
        409,
        'ROUTE_PIN_REQUIRED',
        'Every pending gate needs booked coordinates.',
      );
    const key = JSON.stringify([a, b]);
    if (cache.has(key)) return cache.get(key)!;
    if (cache.size >= POOL_SEARCH_BUDGET.directedLegs)
      throw new ApiError(
        409,
        'POOL_PLANNING_LIMIT',
        'Directed-road preview budget reached. No load was assigned.',
      );
    let result: RoadRoute | null;
    try {
      result = await lookup(a, b, { requireGeometry: true });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      throw new ApiError(
        error.status,
        error.code,
        `${error.message} Failed leg: ${String(from.city || 'Current truck position')} → ${String(to.city || 'Booked gate')}.`,
        error.field,
        error.details,
      );
    }
    if (!result?.geometry)
      throw new ApiError(
        503,
        'ROUTE_UNAVAILABLE',
        'Authoritative road geometry is unavailable; no route was committed.',
      );
    cache.set(key, result);
    return result;
  };
  const routes = async (stops: RemainingStop[]) => {
    const legs: RoadRoute[] = [];
    let from = input.position;
    for (const s of stops) {
      legs.push(await route(from, s.address));
      from = s.address;
    }
    assertRoadRouteGeometryBudget(legs);
    return legs;
  };
  if (input.pendingStopIds && input.incoming)
    throw new ApiError(
      400,
      'STOP_ORDER_REPLAN_ONLY',
      'Stop order edits require a standalone REPLAN operation.',
    );
  const requested = input.pendingStopIds
    ? orderedRemainingStops(input.stops, input.pendingStopIds, input.lockedNext)
    : pending;
  remainingOccupancy(requested, [...onboard], cargo, input.vehicle);
  const baseline = await routes(pending);
  const sum = (legs: RoadRoute[], field: 'distanceM' | 'durationSeconds') =>
    legs.reduce((n, l) => n + l[field], 0);
  const candidates: RemainingStop[][] = [];
  if (!input.incoming) candidates.push(requested);
  else {
    const pickup: RemainingStop = {
      id: randomUUID(),
      sequence: 0,
      kind: 'PICKUP',
      address: input.incoming.origin,
      pickupConsignmentIds: [input.incoming.id],
      dropConsignmentIds: [],
      completed: false,
    };
    const drops: RemainingStop[] = input.incoming.split_plan
      ? input.incoming.split_plan.drops.map((allocation, index, all) => ({
          id: randomUUID(),
          sequence: 0,
          kind: 'DROP',
          address: allocation.address,
          pickupConsignmentIds: [],
          dropConsignmentIds:
            index === all.length - 1 ? [input.incoming!.id] : [],
          partialDropConsignmentIds:
            index < all.length - 1 ? [input.incoming!.id] : [],
          splitDropId: allocation.id,
          splitDrop: { ...allocation, consignmentId: input.incoming!.id },
          completed: false,
        }))
      : [
          {
            id: randomUUID(),
            sequence: 0,
            kind: 'DROP',
            address: input.incoming.destination,
            pickupConsignmentIds: [],
            dropConsignmentIds: [input.incoming.id],
            completed: false,
          },
        ];

    for (let i = input.lockedNext ? 1 : 0; i <= pending.length; i++) {
      for (let j = i + 1; j <= pending.length + 1; j++) {
        const order = [...pending];
        order.splice(i, 0, pickup);
        order.splice(j, 0, ...drops);
        candidates.push(order);
      }
    }
  }
  let best: RemainingPoolPlan | undefined, firstError: ApiError | undefined;
  for (const future of candidates) {
    try {
      const { legCargo, capacity } = remainingOccupancy(
        future,
        [...onboard],
        cargo,
        input.vehicle,
      );
      const legs = await routes(future);
      let elapsed = 0,
        conditional = false;
      const now = input.now ?? Date.now();
      const deliveryEstimates: RemainingPoolPlan['deliveryEstimates'] = [];
      for (const [index, s] of future.entries()) {
        elapsed += estimatedDurationSeconds(legs[index]!.durationSeconds, 1);
        for (const id of s.pickupConsignmentIds) {
          const c = cargo.find((c) => c.id === id)!;
          conditional ||= c.is_cargo_ready !== true;
          const earliestPickup = pickupNotBefore(c);
          if (earliestPickup !== null)
            elapsed = Math.max(
              elapsed,
              (earliestPickup - now) / 1000 +
                platformTariff.serviceMinutesPerStop * 60,
            );
        }
        for (const id of s.dropConsignmentIds) {
          const c = cargo.find((c) => c.id === id)!;
          const eta = now + elapsed * 1000;
          if (
            c.scheduled_delivery_at &&
            eta > new Date(c.scheduled_delivery_at).getTime()
          )
            throw new ApiError(
              409,
              'DELIVERY_WINDOW_CONFLICT',
              'A remaining delivery exceeds its booked deadline.',
            );
          deliveryEstimates.push({
            consignmentId: id,
            estimatedDeliveryAt: new Date(eta).toISOString(),
            conditionalOnReadiness: conditional,
          });
        }
      }
      if (!Number.isFinite(new Date(input.plannedEndAt).getTime()))
        throw new ApiError(
          409,
          'DELIVERY_WINDOW_CONFLICT',
          'The trip finish time is invalid. Fleet must explicitly correct its schedule.',
        );
      if (now + elapsed * 1000 > new Date(input.plannedEndAt).getTime())
        throw new ApiError(
          409,
          'DELIVERY_WINDOW_CONFLICT',
          `Remaining route would finish around ${scheduleTime(now + elapsed * 1000)}; the trip must finish by ${scheduleTime(new Date(input.plannedEndAt).getTime())}. Review pickup restrictions or explicitly replan the trip; refreshing GPS does not extend its schedule.`,
          undefined,
          {
            tripFinishAt: input.plannedEndAt,
            estimatedFinishAt: new Date(now + elapsed * 1000).toISOString(),
            pickupRestrictions: future.flatMap((s) =>
              s.pickupConsignmentIds.flatMap((id) => {
                const c = cargo.find((c) => c.id === id)!;
                const at = pickupNotBefore(c);
                return at === null
                  ? []
                  : [
                      {
                        consignmentId: id,
                        earliestPickupAt: new Date(at).toISOString(),
                        source: c.pickup_timing_source ?? 'LEGACY_UNSPECIFIED',
                      },
                    ];
              }),
            ),
          },
        );
      const plan: RemainingPoolPlan = {
        stops: [...history, ...future].map((s, i) => ({ ...s, sequence: i })),
        preservedStopCount: prefix,
        preservedLegCount: prefix - 1,
        legs,
        remainingLegs: legs,
        legCargo,
        capacity,
        deliveryEstimates,
        readinessUncertain: conditional,
        distanceM: sum(legs, 'distanceM'),
        durationSeconds: sum(legs, 'durationSeconds'),
        extraDistanceM: Math.max(
          0,
          sum(legs, 'distanceM') - sum(baseline, 'distanceM'),
        ),
        extraDurationSeconds: Math.max(
          0,
          sum(legs, 'durationSeconds') - sum(baseline, 'durationSeconds'),
        ),
        dropIds: deliveryEstimates.map((e) => e.consignmentId),
        truckSafe: false,
        policyVersion: 'REMAINING_ROUTE_V2',
      };
      if (!best || plan.durationSeconds < best.durationSeconds) best = plan;
    } catch (e) {
      if (
        !(e instanceof ApiError) ||
        e.status !== 409 ||
        e.code === 'POOL_PLANNING_LIMIT'
      )
        throw e;
      firstError ??= e;
    }
  }
  if (!best)
    throw (
      firstError ??
      new ApiError(
        409,
        'NO_FEASIBLE_POOL_ROUTE',
        'No remaining-route insertion fits current constraints.',
      )
    );
  return best;
}

/** Preserve completed allocations and distribute only each price's unallocated remainder. */
export function allocateRemainingPoolFreight(
  plan: Pick<RemainingPoolPlan, 'legs' | 'legCargo'>,
  quotes: readonly { consignmentId: string; amountMinor: string }[],
  past: readonly { consignment_id: string; allocated_minor: string }[],
) {
  const remaining = quotes
    .map((q) => {
      const retained = past
        .filter((p) => p.consignment_id === q.consignmentId)
        .reduce((n, p) => n + BigInt(p.allocated_minor), 0n);
      const amount = BigInt(q.amountMinor) - retained;
      if (
        amount < 0n ||
        (!plan.legCargo.some((ids) => ids.includes(q.consignmentId)) &&
          amount !== 0n)
      )
        throw new ApiError(
          409,
          'FREIGHT_ALLOCATION_CONFLICT',
          'Completed allocation history does not reconcile to the fixed accepted price.',
        );
      return { ...q, amountMinor: amount.toString() };
    })
    .filter((q) => plan.legCargo.some((ids) => ids.includes(q.consignmentId)));
  return allocatePoolFreight(plan.legs, plan.legCargo, remaining);
}
