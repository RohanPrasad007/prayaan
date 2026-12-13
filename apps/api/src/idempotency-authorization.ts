import { createHash } from 'node:crypto';
import type { Request } from 'express';
import type { PoolClient } from 'pg';
import type { Actor } from './http.js';

const digest = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function replayContext(request: Request, actor: Actor): string {
  const query = [
    ...new URL(request.originalUrl, 'http://local.test').searchParams,
  ].sort(([a], [b]) => a.localeCompare(b));
  return digest([actor.appScope ?? 'legacy', query]);
}

/** Conservative permission snapshot, never a replacement for normal route/RLS checks.
 * Capture AFTER the handler commits so that its own activation/assignment writes
 * do not invalidate an immediate retry. No tokens or bank details are stored.
 * Any permission drift requires resource reconciliation; the effect is not rerun.
 */
export async function replayAuthorization(
  query: Pick<PoolClient, 'query'>,
  actor: Actor,
  request: Request,
): Promise<string> {
  const rawTrip = request.params.tripId ?? request.body?.tripId;
  const tripId =
    typeof rawTrip === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      rawTrip,
    )
      ? rawTrip
      : null;
  const result = await query.query(
    `select jsonb_build_object(
    'platformRole',app.platform_role(),
    'memberships',coalesce((select jsonb_agg(jsonb_build_array(m.business_id,m.role,m.status,b.kind,b.status,
      coalesce((select jsonb_agg(jsonb_build_array(c.capability,c.status) order by c.capability)
        from app.business_capabilities c where c.business_id=m.business_id),'[]'::jsonb)) order by m.business_id)
      from app.business_memberships m left join app.businesses b on b.id=m.business_id
      where m.auth_user_id=$1 and m.status='ACTIVE'),'[]'::jsonb),
    'drivers',coalesce((select jsonb_agg(jsonb_build_array(d.id,d.owner_business_id,d.status,d.kyc_status,
      exists(select 1 from app.driver_sessions s where s.driver_id=d.id and s.auth_session_id=$2
        and s.active and s.revoked_at is null),
      coalesce((select jsonb_agg(jsonb_build_array(a.id,a.trip_id,a.vehicle_id,a.status) order by a.id)
        from app.driver_assignments a where a.driver_id=d.id and a.trip_id=$3::uuid),'[]'::jsonb)) order by d.id)
      from app.drivers d where d.auth_user_id=$1),'[]'::jsonb)
    ) as authorization`,
    [actor.userId, actor.sessionId, tripId],
  );
  if (!result.rows[0]?.authorization)
    throw new Error('Idempotency authorization snapshot unavailable');
  return digest(result.rows[0].authorization);
}

export type ReplayEnvelope = {
  vtReplayVersion: 1;
  context: string;
  authorization: string;
  body: unknown;
};
export function replayEnvelope(value: unknown): ReplayEnvelope | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<ReplayEnvelope>;
  return record.vtReplayVersion === 1 &&
    typeof record.context === 'string' &&
    /^[a-f0-9]{64}$/.test(record.context) &&
    typeof record.authorization === 'string' &&
    /^[a-f0-9]{64}$/.test(record.authorization) &&
    Object.hasOwn(record, 'body')
    ? (record as ReplayEnvelope)
    : null;
}
