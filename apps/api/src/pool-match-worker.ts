import { randomUUID } from 'node:crypto';
import {
  actorContext,
  adminPool,
  adminTransaction,
  pool,
  transaction,
} from './db.js';
import { ApiError } from './errors.js';
import { reportUnexpected } from './observability.js';
import {
  poolContext,
  previewSnapshot,
  calculatePlan,
} from './pool-planning-context.js';
import { requireActiveSubscription } from './subscription-entitlement.js';
import { lockVehicleSchedules } from './vehicle-schedule.js';
import {
  poolFingerprint,
  type RemainingPoolPlan,
} from './remaining-pool-plan.js';

/** One bounded qualification per existing worker tick. The provider's shared
 * cache and daily budget remain authoritative; no unbounded route fan-out. */
export async function processPoolMatchOne(
  options: { requestId?: string } = {},
): Promise<boolean> {
  const token = randomUUID();
  const candidate = await adminTransaction(async (q) => {
    const guard = await q.query(
      "select pg_try_advisory_xact_lock(hashtextextended('vt:pool-match-lease',0)) as locked",
    );
    if (!guard.rows[0]?.locked) return null;
    const selected = await q.query(
      `select r.id as request_id,t.id as trip_id,t.owner_business_id as fleet_business_id,
      a.vehicle_id,actor.auth_user_id
      from app.transport_requests r join app.consignments c on c.id=r.consignment_id
      join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
      join app.trips t on t.status='IN_PROGRESS' and t.planned_end_at>now()
        and (r.owner_business_id is null or r.owner_business_id=t.owner_business_id)
      join app.businesses b on b.id=t.owner_business_id and b.status='ACTIVE' and b.kind='FLEET_OWNER'
      join app.business_capabilities cap on cap.business_id=b.id and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
      join app.driver_assignments a on a.trip_id=t.id and a.status='ACKNOWLEDGED'
      join app.vehicles v on v.id=a.vehicle_id and v.accepting_pool_loads and v.status='AVAILABLE' and v.archived_at is null
      join app.drivers d on d.id=a.driver_id and d.status='ACTIVE' and d.kyc_status='APPROVED'
      join lateral(select m.auth_user_id from app.business_memberships m where m.business_id=b.id and m.status='ACTIVE'
        and m.role='OWNER' order by m.auth_user_id limit 1) actor on true
      join lateral(select p.* from app.driver_location_pings p where p.trip_id=t.id and p.driver_id=d.id
        and p.expires_at>now() order by p.captured_at desc,p.id desc limit 1) gps on true
      left join app.pool_match_attempts attempt on attempt.transport_request_id=r.id and attempt.trip_id=t.id
      where ($1::uuid is null or r.id=$1) and r.status in ('OPEN','ACCEPTED') and c.status in ('PENDING','READY') and c.packing_version is not null
        and gps.accuracy_m between 0 and 200 and gps.captured_at>=now()-interval '10 minutes'
        and gps.captured_at<=now()+interval '2 minutes'
        and (attempt.next_attempt_at is null or attempt.next_attempt_at<=now())
        and exists(select 1 from app.subscriptions sub where sub.business_id=b.id and sub.status='ACTIVE_DEMO' and sub.starts_at<=now() and sub.ends_at>now())
        and not exists(select 1 from app.pool_opportunity_dismissals h where h.fleet_business_id=b.id and h.transport_request_id=r.id)
        and not exists(select 1 from app.trip_consignments tc where tc.trip_id=t.id and tc.consignment_id=c.id)
      order by coalesce(attempt.checked_at,'epoch'::timestamptz),
        extensions.ST_Distance(c.origin_geog,extensions.ST_SetSRID(extensions.ST_MakePoint(gps.longitude::float8,gps.latitude::float8),4326)::extensions.geography) nulls last,
        r.id,t.id limit 1`,
      [options.requestId ?? null],
    );
    const row = selected.rows[0];
    if (!row) return null;
    await q.query(
      `insert into app.pool_match_attempts(transport_request_id,trip_id,fleet_business_id,lease_token,next_attempt_at)
      values($1,$2,$3,$4,now()+interval '3 minutes') on conflict(transport_request_id,trip_id)
      do update set lease_token=$4,next_attempt_at=now()+interval '3 minutes',outcome='CHECKING'`,
      [row.request_id, row.trip_id, row.fleet_business_id, token],
    );
    return row;
  });
  if (!candidate) return false;
  let outcome = 'QUALIFIED';
  try {
    await actorContext.run(candidate.auth_user_id, async () => {
      const input = {
        fleetBusinessId: candidate.fleet_business_id,
        tripId: candidate.trip_id,
        requestId: candidate.request_id,
        operation: 'ADD' as const,
      };
      const ctx = await poolContext(
        pool,
        input.tripId,
        input.requestId,
        input.fleetBusinessId,
      );
      const snapshot = previewSnapshot(ctx, input);
      const fingerprint = poolFingerprint(snapshot);
      // Reuse an unexpired qualification without spending provider credits.
      const saved = await pool.query(
        `select 1 from app.pool_match_invitations where transport_request_id=$1 and trip_id=$2 and fingerprint=$3 and expires_at>now()`,
        [input.requestId, input.tripId, fingerprint],
      );
      if (saved.rowCount) return;
      const pendingPickups = new Set([
        ctx.b.id,
        ...ctx.stops
          .filter((s) => !s.completed)
          .flatMap((s) => s.pickupConsignmentIds),
      ]);
      if (
        ctx.planningCargo.some(
          (c) => pendingPickups.has(c.id) && c.is_cargo_ready !== true,
        )
      )
        throw new ApiError(
          409,
          'CARGO_NOT_READY',
          'Automatic invitations require known Seller readiness',
        );
      const plan = await calculatePlan(ctx);
      if (plan.readinessUncertain)
        throw new ApiError(
          409,
          'CARGO_NOT_READY',
          'Automatic invitations require known readiness at every future pickup; manual conditional planning remains available',
        );
      await transaction(async (q) => {
        // Same lock order as the assignment writer; do not hold it during routing.
        await lockVehicleSchedules(q, [candidate.vehicle_id]);
        const fresh = await poolContext(
          q,
          input.tripId,
          input.requestId,
          input.fleetBusinessId,
          true,
        );
        if (poolFingerprint(previewSnapshot(fresh, input)) !== fingerprint)
          throw new ApiError(
            409,
            'STALE_POOL_PREVIEW',
            'Matching facts changed during routing',
          );
        const lease = await q.query(
          `select 1 from app.pool_match_attempts where transport_request_id=$1 and trip_id=$2 and lease_token=$3 and next_attempt_at>now()`,
          [input.requestId, input.tripId, token],
        );
        if (!lease.rowCount)
          throw new ApiError(
            409,
            'MATCH_LEASE_EXPIRED',
            'Matching lease expired',
          );
        const expiresAt = qualificationExpiry(
          fresh.position.captured_at,
          fresh.trip.planned_end_at,
        );
        await requireActiveSubscription(q, input.fleetBusinessId);
        const metrics = qualificationMetrics(plan, fresh.b.id);
        const inserted = await q.query(
          `insert into app.pool_match_invitations
          (transport_request_id,trip_id,fleet_business_id,vehicle_id,position_id,trip_version,cargo_version,freight_estimate_id,fingerprint,
           extra_distance_m,extra_duration_seconds,approach_distance_m,remaining_weight_kg,remaining_volume_m3,expires_at)
          values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
          on conflict(transport_request_id,trip_id) do nothing returning id`,
          [
            input.requestId,
            input.tripId,
            input.fleetBusinessId,
            candidate.vehicle_id,
            fresh.position.id,
            fresh.trip.version,
            fresh.b.version,
            fresh.freight.id,
            fingerprint,
            metrics.extraDistanceM,
            metrics.extraDurationSeconds,
            metrics.approachDistanceM,
            metrics.remainingWeightKg,
            metrics.remainingVolumeM3,
            expiresAt,
          ],
        );
        if (inserted.rows[0]) {
          await q.query(
            `insert into app.outbox_events(kind,aggregate_id,payload) values('POOL_MATCH_INVITED',$1,$2)`,
            [
              inserted.rows[0].id,
              JSON.stringify({
                fleetBusinessId: input.fleetBusinessId,
                requestId: input.requestId,
                tripId: input.tripId,
              }),
            ],
          );
        } else {
          // Same pair refreshes its existing card without another inbox notification.
          await q.query(
            `update app.pool_match_invitations set position_id=$3,trip_version=$4,cargo_version=$5,freight_estimate_id=$6,fingerprint=$7,
            extra_distance_m=$8,extra_duration_seconds=$9,approach_distance_m=$10,remaining_weight_kg=$11,remaining_volume_m3=$12,
            qualified_at=now(),expires_at=$13,vehicle_id=$14 where transport_request_id=$1 and trip_id=$2`,
            [
              input.requestId,
              input.tripId,
              fresh.position.id,
              fresh.trip.version,
              fresh.b.version,
              fresh.freight.id,
              fingerprint,
              metrics.extraDistanceM,
              metrics.extraDurationSeconds,
              metrics.approachDistanceM,
              metrics.remainingWeightKg,
              metrics.remainingVolumeM3,
              expiresAt,
              candidate.vehicle_id,
            ],
          );
        }
      });
    });
  } catch (error) {
    // Do not publish tentative candidates or leak provider errors into Fleet inboxes.
    outcome = error instanceof ApiError ? error.code : 'MATCH_CHECK_FAILED';
    if (!(error instanceof ApiError))
      reportUnexpected(error, { worker: 'pool-matching' });
  }
  await adminPool.query(
    `update app.pool_match_attempts set outcome=$4,checked_at=now(),next_attempt_at=now()+interval '5 minutes'
    where transport_request_id=$1 and trip_id=$2 and lease_token=$3`,
    [candidate.request_id, candidate.trip_id, token, outcome],
  );
  return true;
}

export function qualificationExpiry(
  capturedAt: string | Date,
  tripEnd: string | Date,
  now = Date.now(),
) {
  const expires = Math.min(
    new Date(capturedAt).getTime() + 600_000,
    new Date(tripEnd).getTime(),
    now + 300_000,
  );
  if (!Number.isFinite(expires) || expires <= now)
    throw new ApiError(
      409,
      'FRESH_LOCATION_REQUIRED',
      'Matching facts expired',
    );
  return new Date(expires);
}
export function qualificationMetrics(
  plan: RemainingPoolPlan,
  incomingId: string,
) {
  const pending = plan.stops.filter((s) => !s.completed);
  const pickupIndex = pending.findIndex((s) =>
    s.pickupConsignmentIds.includes(incomingId),
  );
  if (pickupIndex < 0)
    throw new ApiError(
      409,
      'MATCH_METRICS_UNAVAILABLE',
      'Incoming pickup is missing',
    );
  const result = {
    extraDistanceM: Math.max(0, plan.extraDistanceM),
    extraDurationSeconds: Math.max(0, plan.extraDurationSeconds),
    approachDistanceM: plan.remainingLegs
      .slice(0, pickupIndex + 1)
      .reduce((n, l) => n + l.distanceM, 0),
    remainingWeightKg: plan.capacity.remainingWeightKg,
    remainingVolumeM3: plan.capacity.remainingVolumeM3,
  };
  if (!Object.values(result).every((v) => Number.isFinite(v) && v >= 0))
    throw new ApiError(
      409,
      'MATCH_METRICS_UNAVAILABLE',
      'Qualification metrics unavailable',
    );
  return result;
}
