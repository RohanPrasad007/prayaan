import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';
import type { readPoolExecution } from './pool-stop-execution.js';
type Stop = NonNullable<
  Awaited<ReturnType<typeof readPoolExecution>>
>['stops'][number];
export async function prepareSplitDrop(
  client: PoolClient,
  actorId: string,
  driverId: string,
  tripId: string,
  stop: Stop,
  input: { expectedTripVersion: number; evidenceId?: string },
) {
  const consignmentId = stop.splitDrop!.consignmentId;
  const c = (
    await client.query(
      'select * from app.consignments where id=$1 for update',
      [consignmentId],
    )
  ).rows[0];
  if (!c || c.status !== 'IN_TRANSIT')
    throw new ApiError(
      409,
      'INVALID_DELIVERY_STATE',
      'Only in-transit cargo can prepare its next drop',
    );
  const load = (
    await client.query(
      'select * from app.load_events where trip_id=$1 and split_drop_id=$2',
      [tripId, stop.splitDropId],
    )
  ).rows[0];
  if (!load || !['RECORDED', 'RESOLVED'].includes(load.status))
    throw new ApiError(
      409,
      'QUANTITY_REVIEW_REQUIRED',
      'Record and resolve this drop’s measured quantities first',
    );
  const evidence = await client.query(
    `select 1 from app.evidence_records e join app.media_assets m on m.id=e.media_asset_id and m.status='READY'
    where e.id=$1 and e.trip_id=$2 and e.driver_id=$3 and e.kind='DELIVERY'`,
    [input.evidenceId ?? null, tripId, driverId],
  );
  if (!evidence.rowCount)
    throw new ApiError(
      400,
      'EVIDENCE_REQUIRED',
      'A separate ready delivery photo is required at this gate',
    );
  const reused = await client.query(
    `select 1 from app.trip_events where trip_id=$1 and kind in('POOL_STOP_PREPARED','POOL_STOP_COMPLETED')
    and (details->>'stopId'=$2 or details->>'evidenceId'=$3)`,
    [tripId, stop.id, input.evidenceId],
  );
  if (reused.rowCount)
    throw new ApiError(
      409,
      'DROP_ALREADY_PREPARED',
      'Refresh the existing prepared receipt; evidence cannot be reused',
    );
  const blockers = await client.query(
    `select 1 where exists(select 1 from app.trip_exceptions where trip_id=$1 and status='OPEN')
    or exists(select 1 from app.trip_change_approvals p join app.driver_assignments a on a.id=p.assignment_id
    where p.trip_id=$1 and p.status in('PENDING','REJECTED') and a.status='ACKNOWLEDGED')`,
    [tripId],
  );
  if (blockers.rowCount)
    throw new ApiError(
      409,
      'DELIVERY_BLOCKED',
      'Resolve open exceptions and assignment approvals before handover',
    );
  const final = stop.dropConsignmentIds.includes(consignmentId);
  if (
    final &&
    !(
      await client.query('select app.split_delivery_balanced($1,$2) as ok', [
        tripId,
        consignmentId,
      ])
    ).rows[0]?.ok
  )
    throw new ApiError(
      409,
      'SPLIT_RECONCILIATION_REQUIRED',
      'Final measured totals must balance actual loading, or Fleet must explicitly account for the remaining shortage',
    );
  await client.query(
    "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'POOL_STOP_PREPARED',$3)",
    [
      tripId,
      actorId,
      JSON.stringify({
        stopId: stop.id,
        consignmentId,
        splitDropId: stop.splitDropId,
        kind: 'DROP',
        evidenceId: input.evidenceId,
      }),
    ],
  );
  if (final) {
    await client.query(
      "update app.consignments set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id=$1",
      [consignmentId],
    );
    await client.query(
      "insert into app.outbox_events(kind,aggregate_id,payload) values('CONSIGNMENT_DELIVERY_SUBMITTED',$1,$2)",
      [
        consignmentId,
        JSON.stringify({
          tripId,
          orderId: c.order_id,
          evidenceId: input.evidenceId,
        }),
      ],
    );
  }
  // A prepared drop is not a completed stop. Receiver OTP is a separate action.
  await client.query('update app.trips set version=version+1 where id=$1', [
    tripId,
  ]);
  return {
    tripId,
    stopId: stop.id,
    consignmentId,
    splitDropId: stop.splitDropId,
    tripStatus: 'IN_PROGRESS',
    tripVersion: input.expectedTripVersion + 1,
    buyerSignoffRequired: true,
    final,
  };
}
