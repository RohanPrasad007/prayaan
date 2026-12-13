import { z } from 'zod';
import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';
import { readPoolExecution } from './pool-stop-execution.js';
import { readSplitExecution } from './split-delivery-store.js';
import { splitRemainingCargo } from './split-delivery.js';
import { poolFingerprint } from './remaining-pool-plan.js';
import { splitExecutionReadSchema } from './routes/split-delivery-schema.js';
const uuid = z.uuid(),
  quantity = z.object({
    weightKg: z.string(),
    packageCount: z.number().int(),
    items: z.array(z.object({ orderItemId: uuid, quantity: z.string() })),
  });
const measurement = quantity.extend({
  id: uuid,
  kind: z.enum(['LOAD', 'UNLOAD']),
  status: z.string(),
  splitDropId: uuid.nullable(),
  evidenceId: uuid.nullable(),
});
export const fleetTripProgressReadSchema = z.object({
  data: z
    .object({
      tripId: uuid,
      businessId: uuid,
      tripVersion: z.number().int(),
      tripStatus: z.string(),
      fingerprint: z.string(),
      routeRevision: z.number().int(),
      waiting: z.boolean(),
      stops: z.array(
        z.object({
          id: uuid,
          sequence: z.number().int(),
          kind: z.string(),
          label: z.string(),
          cargoIds: z.array(uuid),
          completed: z.boolean(),
          completedAt: z.string().nullable(),
          preparedAt: z.string().nullable(),
          evidenceId: uuid.nullable(),
          proofMediaAssetId: uuid.nullable(),
          receiptVerifiedAt: z.string().nullable(),
          splitDropId: uuid.nullable(),
          measurement: measurement.nullable(),
        }),
      ),
      actualOrder: z.array(
        z.object({ stopId: uuid, completedAt: z.string().nullable() }),
      ),
      consignments: z.array(
        z.object({
          id: uuid,
          publicRef: z.string(),
          status: z.string(),
          pickupState: z.string(),
          reviewRequired: z.boolean(),
          loaded: measurement.nullable(),
          unloaded: quantity.nullable(),
          remaining: quantity.nullable(),
          capacityReservedThroughStopId: uuid.nullable(),
          splitState: splitExecutionReadSchema.shape.data,
        }),
      ),
      legs: z.array(
        z.object({
          id: uuid,
          sequence: z.number().int(),
          fromStopId: uuid,
          toStopId: uuid,
          consignmentIds: z.array(uuid),
          plannedWeightKg: z.number(),
          plannedVolumeM3: z.number(),
          plannedPackageCount: z.number().nullable(),
          recordedCargo: z.array(
            z.object({
              consignmentId: uuid,
              remaining: quantity.nullable(),
              reviewRequired: z.boolean(),
            }),
          ),
        }),
      ),
      exceptions: z.array(
        z.object({
          id: uuid,
          kind: z.string(),
          status: z.string(),
          description: z.string(),
        }),
      ),
    })
    .nullable(),
});
export type FleetTripProgress = NonNullable<
  z.infer<typeof fleetTripProgressReadSchema>['data']
>;

/** Exact measured remainder, never subtract a shortage or a planned allocation as a physical unload. */
export function recordedRemaining(
  loaded: z.infer<typeof measurement> | undefined,
  unloads: z.infer<typeof measurement>[],
) {
  return loaded ? splitRemainingCargo(loaded, unloads) : null;
}
export async function readFleetTripProgress(
  q: PoolClient,
  tripId: string,
  businessId: string,
) {
  // Route/stop execution writers lock this same trip before changing physical state.
  const trip = (
    await q.query(
      'select version,status from app.trips where id=$1 and owner_business_id=$2 for share',
      [tripId, businessId],
    )
  ).rows[0];
  if (!trip) throw new ApiError(404, 'NOT_FOUND', 'Fleet trip not found');
  const execution = await readPoolExecution(q, tripId);
  if (!execution) return null;
  const [measurements, events, exceptions, proofMedia] = await Promise.all([
    q.query(
      `select e.id,e.consignment_id,e.kind,e.status,e.split_drop_id as "splitDropId",e.evidence_id as "evidenceId",e.actual_weight_kg::text as "weightKg",e.actual_package_count as "packageCount",
   coalesce((select jsonb_agg(jsonb_build_object('orderItemId',i.order_item_id,'quantity',i.actual_quantity::text) order by i.order_item_id) from app.load_event_items i where i.load_event_id=e.id),'[]') as items from app.load_events e where e.trip_id=$1 order by e.created_at,e.id`,
      [tripId],
    ),
    q.query(
      "select kind,details,created_at from app.trip_events where trip_id=$1 and kind in('POOL_STOP_COMPLETED','POOL_STOP_PREPARED') order by created_at,id",
      [tripId],
    ),
    q.query(
      'select id,kind,status,description from app.trip_exceptions where trip_id=$1 order by created_at,id',
      [tripId],
    ),
    q.query(
      'select evidence_id as id,media_asset_id from app.fleet_stop_proof_media($1)',
      [tripId],
    ),
  ]);
  const measured = measurements.rows.map((row) => ({
    ...measurement.parse(row),
    consignmentId: row.consignment_id as string,
  }));
  const consignments = await Promise.all(
    execution.consignments.map(async (c) => {
      const own = measured.filter((e) => e.consignmentId === c.id),
        loaded = own.find((e) => e.kind === 'LOAD'),
        unloads = own.filter((e) => e.kind === 'UNLOAD');
      const splitState = await readSplitExecution(q, tripId, c.id);
      const remaining = recordedRemaining(loaded, unloads);
      return {
        id: c.id,
        publicRef: c.public_ref,
        status: c.status,
        pickupState: c.pickupState,
        reviewRequired: own.some((e) => e.status === 'REVIEW_REQUIRED'),
        loaded: loaded ?? null,
        remaining,
        unloaded:
          loaded && remaining ? splitRemainingCargo(loaded, [remaining]) : null,
        capacityReservedThroughStopId:
          execution.stops.find((s) => s.dropConsignmentIds.includes(c.id))
            ?.id ?? null,
        splitState,
      };
    }),
  );
  const stops = execution.stops.map((s) => {
    const completed = events.rows.find(
        (e) => e.kind === 'POOL_STOP_COMPLETED' && e.details?.stopId === s.id,
      ),
      prepared = events.rows.find(
        (e) => e.kind === 'POOL_STOP_PREPARED' && e.details?.stopId === s.id,
      );
    const ids = [
      ...s.pickupConsignmentIds,
      ...s.dropConsignmentIds,
      ...(s.partialDropConsignmentIds ?? []),
    ];
    const m = measured.find((e) =>
      s.splitDropId
        ? e.splitDropId === s.splitDropId
        : !e.splitDropId &&
          ids.includes(e.consignmentId) &&
          e.kind === (s.kind === 'PICKUP' ? 'LOAD' : 'UNLOAD'),
    );
    const c = consignments.find((c) => ids.includes(c.id)),
      splitDrop = c?.splitState?.drops.find((d) => d.id === s.splitDropId);
    const proofId =
      completed?.details?.evidenceId ??
      prepared?.details?.evidenceId ??
      (s.kind === 'PICKUP' ? m?.evidenceId : null) ??
      null;
    return {
      id: s.id,
      sequence: s.sequence,
      kind: s.kind,
      label: String(s.address.address ?? s.address.city ?? 'Booked gate'),
      cargoIds: ids,
      completed: s.completed,
      completedAt: completed?.created_at?.toISOString() ?? null,
      preparedAt: prepared?.created_at?.toISOString() ?? null,
      evidenceId: proofId,
      proofMediaAssetId:
        proofMedia.rows.find((p) => p.id === proofId)?.media_asset_id ?? null,
      receiptVerifiedAt:
        splitDrop?.receipt?.verifiedAt ??
        (s.kind === 'DROP' && !s.splitDropId
          ? (execution.consignments
              .find((c) => ids.includes(c.id))
              ?.receiptVerifiedAt?.toISOString?.() ??
            execution.consignments.find((c) => ids.includes(c.id))
              ?.receiptVerifiedAt ??
            null)
          : null),
      splitDropId: s.splitDropId ?? null,
      measurement: m ?? null,
    };
  });
  const legs = execution.legs.map((l) => ({
    ...l,
    recordedCargo: l.consignmentIds.map((id) => {
      const own = measured.filter((e) => e.consignmentId === id),
        loaded = own.find((e) => e.kind === 'LOAD');
      const previous = stops.filter(
        (s) =>
          s.sequence <= l.sequence &&
          s.kind === 'DROP' &&
          s.cargoIds.includes(id),
      );
      const unloaded = own.filter(
        (e) =>
          e.kind === 'UNLOAD' &&
          previous.some((s) =>
            s.splitDropId ? e.splitDropId === s.splitDropId : !e.splitDropId,
          ),
      );
      return {
        consignmentId: id,
        remaining: recordedRemaining(loaded, unloaded),
        reviewRequired:
          !!loaded &&
          [loaded, ...unloaded].some((e) => e.status === 'REVIEW_REQUIRED'),
      };
    }),
  }));
  const data = {
    tripId,
    businessId,
    tripVersion: trip.version,
    tripStatus: trip.status,
    routeRevision: execution.revision.trip_version,
    waiting: !!execution.waiting,
    stops,
    actualOrder: stops
      .filter((s) => s.completed)
      .sort(
        (a, b) =>
          (a.completedAt ?? '').localeCompare(b.completedAt ?? '') ||
          a.sequence - b.sequence,
      )
      .map((s) => ({ stopId: s.id, completedAt: s.completedAt })),
    consignments,
    legs,
    exceptions: exceptions.rows,
  };
  // Parse strips internal projected fields and proves the public contract before returning it.
  const result = fleetTripProgressReadSchema.safeParse({
    data: JSON.parse(
      JSON.stringify({ ...data, fingerprint: poolFingerprint(data) }),
    ),
  });
  if (!result.success)
    throw new ApiError(
      409,
      'STOP_PROGRESS_CONFLICT',
      'Saved progress is inconsistent. Refresh or ask Fleet to reconcile its recorded evidence.',
    );
  return result.data.data;
}
