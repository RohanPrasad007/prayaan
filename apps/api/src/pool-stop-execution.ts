import type { Pool } from 'pg';
import { ApiError } from './errors.js';
import { readStopCargoPlan } from './stop-cargo-plan.js';
import type { RemainingStop } from './remaining-pool-plan.js';

/** Physical evidence/status, never an array index, establishes historical pickup completion. */
export function poolStopCompletion(
  stops: Omit<RemainingStop, 'completed'>[],
  events: { kind: string; details?: Record<string, any> }[],
  cargo: { id: string; status: string }[],
  loads: {
    consignment_id: string;
    kind: string;
    status: string;
    evidence_id?: string;
  }[],
) {
  const completed = new Set(
    events
      .filter((e) => e.kind === 'POOL_STOP_COMPLETED')
      .map((e) => e.details?.stopId),
  );
  return stops.map((stop) => ({
    ...stop,
    completed:
      completed.has(stop.id) ||
      (stop.kind === 'PICKUP' &&
        stop.pickupConsignmentIds.length > 0 &&
        stop.pickupConsignmentIds.every(
          (id) =>
            cargo.some(
              (c) =>
                c.id === id &&
                [
                  'IN_TRANSIT',
                  'DELIVERY_PENDING_CONFIRMATION',
                  'DELIVERED',
                ].includes(c.status),
            ) &&
            loads.some(
              (e) =>
                e.consignment_id === id &&
                e.kind === 'LOAD' &&
                ['RECORDED', 'RESOLVED'].includes(e.status) &&
                !!e.evidence_id,
            ),
        )),
  }));
}
export function poolPickupState(
  c: {
    status: string;
    is_cargo_ready?: boolean;
    target_pickup_at?: string | Date | null;
    arrivedAt?: string | null;
  },
  now = Date.now(),
) {
  if (c.status !== 'ASSIGNED' && !['PENDING', 'READY'].includes(c.status))
    return c.status;
  if (c.is_cargo_ready === true) return 'READY_FOR_PICKUP';
  if (c.arrivedAt) return 'ARRIVED_WAITING';
  const target = c.target_pickup_at
    ? new Date(c.target_pickup_at).getTime()
    : NaN;
  return Number.isFinite(target)
    ? target < now
      ? 'DELAYED_AWAITING_READINESS'
      : 'SCHEDULED_AWAITING_READINESS'
    : 'AWAITING_SELLER_READINESS';
}
type Queryable = Pick<Pool, 'query'>;
export async function readPoolExecution(
  q: Queryable,
  tripId: string,
  driverId?: string,
) {
  const revision = await q.query(
    'select trip_version,created_at from app.pool_route_revisions where trip_id=$1 order by trip_version desc,created_at desc,id desc limit 1',
    [tripId],
  );
  if (!revision.rowCount) {
    const initial = await q.query(
      `select t.version as trip_version,t.created_at from app.trips t
      where t.id=$1 and exists(select 1 from app.trip_consignments tc join app.consignment_split_plans p
      on p.consignment_id=tc.consignment_id and p.status='ACTIVE' where tc.trip_id=t.id)`,
      [tripId],
    );
    if (!initial.rowCount) return null;
    revision.rows.push(initial.rows[0]);
  }
  const plan = await readStopCargoPlan(q, tripId);
  const completed = await q.query(
    "select kind,details from app.trip_events where trip_id=$1 and kind in('POOL_STOP_COMPLETED','POOL_STOP_PREPARED','DRIVER_ARRIVED') order by created_at desc,id desc",
    [tripId],
  );
  const cargo = await q.query(
    `select c.id,c.public_ref,c.status,c.is_cargo_ready,c.target_pickup_at,c.scheduled_delivery_at,c.estimated_delivery_at,
       exists(select 1 from app.pickup_handoff_codes h
         join app.driver_assignments a on a.trip_id=h.trip_id and a.driver_id=h.verified_by_driver_id
         where h.trip_id=tc.trip_id and h.consignment_id=c.id and h.consumed_at is not null
         and h.revoked_at is null and a.status='ACKNOWLEDGED' and a.driver_id=$2::uuid) as "pickupCodeVerified",
       app.consignment_delivery_receipt_ready(tc.trip_id,c.id) as "receiptReady",
       (select max(h.consumed_at) from app.delivery_handoff_codes h where h.trip_id=tc.trip_id and h.consignment_id=c.id) as "receiptVerifiedAt"
     from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1`,
    [tripId, driverId ?? null],
  );
  const loads = await q.query(
    `select e.consignment_id,e.kind,e.status,e.evidence_id,exists(select 1 from app.load_event_items i where i.load_event_id=e.id and i.actual_quantity<>i.planned_quantity) as item_variance from app.load_events e where e.trip_id=$1`,
    [tripId],
  );
  const stops = poolStopCompletion(
    plan.stops,
    completed.rows,
    cargo.rows,
    loads.rows,
  );
  const consignments = cargo.rows.map((c) => ({
    ...c,
    pickupItemVariance: loads.rows.some(
      (e) =>
        e.consignment_id === c.id &&
        e.kind === 'LOAD' &&
        e.item_variance === true,
    ),
    pickupLoadStatus:
      loads.rows.find((e) => e.consignment_id === c.id && e.kind === 'LOAD')
        ?.status ?? null,
    pickupEvidenceSaved: loads.rows.some(
      (e) => e.consignment_id === c.id && e.kind === 'LOAD' && !!e.evidence_id,
    ),
    estimatedDeliveryConditional: stops.some(
      (s) =>
        !s.completed &&
        s.kind === 'PICKUP' &&
        s.sequence <
          (stops.find((d) => d.dropConsignmentIds.includes(c.id))?.sequence ??
            -1) &&
        s.pickupConsignmentIds.some((id) =>
          cargo.rows.some(
            (item) => item.id === id && item.is_cargo_ready !== true,
          ),
        ),
    ),
    arrivedAt:
      completed.rows.find(
        (e) => e.kind === 'DRIVER_ARRIVED' && e.details?.consignmentId === c.id,
      )?.details?.capturedAt ?? null,
    pickupState: poolPickupState({
      ...c,
      arrivedAt: completed.rows.find(
        (e) => e.kind === 'DRIVER_ARRIVED' && e.details?.consignmentId === c.id,
      )?.details?.capturedAt,
    }),
    deliveryEvidenceId:
      completed.rows.find(
        (e) =>
          e.kind === 'POOL_STOP_PREPARED' &&
          e.details?.consignmentId === c.id &&
          e.details?.kind === 'DROP',
      )?.details?.evidenceId ?? null,
  }));
  return {
    consignments,
    ...plan,
    stops,
    nextStop: stops.find((s) => !s.completed) ?? null,
    executionState: 'STOP_LEVEL' as const,
    revision: revision.rows[0],
    waiting:
      stops.find((s) => !s.completed)?.kind === 'PICKUP' &&
      stops
        .find((s) => !s.completed)!
        .pickupConsignmentIds.some((id) =>
          cargo.rows.some((c) => c.id === id && !c.is_cargo_ready),
        ),
  };
}
export async function assertNextPoolCargo(
  q: Queryable,
  tripId: string,
  consignmentId: string,
  kind: 'LOAD' | 'UNLOAD',
) {
  const execution = await readPoolExecution(q, tripId);
  if (!execution) return;
  const ids =
    kind === 'LOAD'
      ? execution.nextStop?.pickupConsignmentIds
      : [
          ...(execution.nextStop?.dropConsignmentIds ?? []),
          ...(execution.nextStop?.partialDropConsignmentIds ?? []),
        ];
  if (!ids?.includes(consignmentId))
    throw new ApiError(
      409,
      'STOP_SEQUENCE_REQUIRED',
      'Refresh the route and complete the current stop before this cargo action',
    );
}
export async function rejectWholePooledDelivery(q: Queryable, tripId: string) {
  const exists = await q.query(
    `select 1 from app.pool_route_revisions where trip_id=$1 union all
      select 1 from app.trip_consignments tc join app.consignment_split_plans p on p.consignment_id=tc.consignment_id and p.status='ACTIVE' where tc.trip_id=$1`,
    [tripId],
  );
  if (exists.rowCount)
    throw new ApiError(
      409,
      'CONSIGNMENT_DELIVERY_REQUIRED',
      'Use the current stop delivery; whole-trip delivery would affect other buyers',
    );
}
