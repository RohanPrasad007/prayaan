import type { PoolClient } from 'pg';
import { ApiError } from './http.js';
import { cargoPriceFingerprint } from './platform-tariff.js';

export async function createTransportRequest(
  client: PoolClient,
  consignmentId: string,
  fleetBusinessId: string | null,
  orderId: string,
) {
  if (fleetBusinessId) {
    const fleet = await client.query(
      `select 1 from app.businesses b join app.business_capabilities c on c.business_id=b.id
       where b.id=$1 and b.status='ACTIVE' and c.capability='FLEET_OPERATOR' and c.status='ACTIVE'`,
      [fleetBusinessId],
    );
    if (!fleet.rowCount)
      throw new ApiError(400, 'INVALID_FLEET', 'Fleet business unavailable');
  }
  const inserted = await client.query(
    `insert into app.transport_requests (public_ref,consignment_id,owner_business_id)
     values ($1,$2,$3) on conflict (consignment_id) do nothing returning *`,
    [
      `TRQ-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
      consignmentId,
      fleetBusinessId,
    ],
  );
  if (!inserted.rows[0]) {
    const existing = await client.query(
      'select * from app.transport_requests where consignment_id=$1',
      [consignmentId],
    );
    if (existing.rows[0]?.status === 'REJECTED') {
      const reopened = await client.query(
        `update app.transport_requests set owner_business_id=$2,status='OPEN',
           accepted_at=null,accepted_by_auth_user_id=null,
           rejected_at=null,rejection_reason=null,rejected_by_auth_user_id=null
         where id=$1 and status='REJECTED' returning *`,
        [existing.rows[0].id, fleetBusinessId],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRANSPORT_REQUEST_CREATED',$1,$2)",
        [
          reopened.rows[0].id,
          JSON.stringify({
            ownerBusinessId: fleetBusinessId,
            consignmentId,
            orderId,
            scope: fleetBusinessId ? 'TARGETED' : 'OPEN_POOL',
          }),
        ],
      );
      return { request: reopened.rows[0], created: false };
    }
    if (existing.rows[0]?.owner_business_id === fleetBusinessId)
      return { request: existing.rows[0], created: false };
    if (
      fleetBusinessId &&
      existing.rows[0]?.owner_business_id === null &&
      existing.rows[0].status === 'OPEN'
    ) {
      const targeted = await client.query(
        "update app.transport_requests set owner_business_id=$2 where id=$1 and owner_business_id is null and status='OPEN' returning *",
        [existing.rows[0].id, fleetBusinessId],
      );
      if (!targeted.rows[0])
        throw new ApiError(
          409,
          'TRANSPORT_REQUEST_CLAIMED',
          'Another fleet claimed the request',
        );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRANSPORT_REQUEST_CREATED',$1,$2)",
        [
          targeted.rows[0].id,
          JSON.stringify({
            ownerBusinessId: fleetBusinessId,
            consignmentId,
            orderId,
          }),
        ],
      );
      return { request: targeted.rows[0], created: false };
    }
    throw new ApiError(
      409,
      'TRANSPORT_REQUEST_EXISTS',
      'Consignment is already assigned to a fleet request',
    );
  }
  await client.query(
    "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRANSPORT_REQUEST_CREATED',$1,$2)",
    [
      inserted.rows[0].id,
      JSON.stringify({
        ownerBusinessId: fleetBusinessId,
        consignmentId,
        orderId,
        scope: fleetBusinessId ? 'TARGETED' : 'OPEN_POOL',
      }),
    ],
  );
  if (!fleetBusinessId) {
    await client.query(
      `insert into app.outbox_events (kind,aggregate_id,payload)
       select 'TRANSPORT_REQUEST_AVAILABLE',$1,
         jsonb_build_object('consignmentId',c.id,'orderId',c.order_id,'scope','OPEN_POOL')
       from app.consignments c join app.orders o on o.id=c.order_id
       where c.id=$2 and c.status in ('PENDING','READY') and o.status='CONFIRMED'`,
      [inserted.rows[0].id, consignmentId],
    );
  }
  return { request: inserted.rows[0], created: true };
}

export function assertRequestClaimable(
  request: Record<string, unknown>,
  fleetBusinessId: string,
): void {
  if (
    request.status !== 'OPEN' &&
    !(
      request.status === 'ACCEPTED' &&
      request.owner_business_id === fleetBusinessId
    )
  ) {
    throw new ApiError(
      409,
      'REQUEST_CLOSED',
      'Transport request cannot be planned',
    );
  }
  if (
    request.owner_business_id &&
    request.owner_business_id !== fleetBusinessId
  ) {
    throw new ApiError(
      409,
      'REQUEST_UNAVAILABLE',
      'Transport request belongs to another fleet',
    );
  }
}

export async function assignTransportRequest(
  client: PoolClient,
  request: Record<string, unknown>,
  fleetBusinessId: string,
): Promise<void> {
  const updated = await client.query(
    `update app.transport_requests set owner_business_id=$2,status='ASSIGNED'
     where id=$1 and status in ('OPEN','ACCEPTED') and (owner_business_id is null or owner_business_id=$2)
     returning id`,
    [request.id, fleetBusinessId],
  );
  if (!updated.rows[0])
    throw new ApiError(
      409,
      'REQUEST_CLAIMED',
      'Another fleet claimed the request',
    );
  await bindAcceptedRequestFreight(client, request, fleetBusinessId);
  await client.query(
    "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRANSPORT_REQUEST_CLAIMED',$1,$2)",
    [
      request.id,
      JSON.stringify({
        fleetBusinessId,
        consignmentId: request.consignment_id,
      }),
    ],
  );
}

export async function bindAcceptedRequestFreight(
  client: PoolClient,
  request: Record<string, unknown>,
  fleetBusinessId: string,
): Promise<void> {
  const prices = await client.query(
    "select * from app.freight_estimates where consignment_id=$1 and source in ('CARRIER_QUOTE','PLATFORM_TARIFF') and accepted_at is not null and superseded_at is null",
    [request.consignment_id],
  );
  const price = prices.rows[0];
  if (
    !price ||
    prices.rowCount !== 1 ||
    (price.carrier_business_id && price.carrier_business_id !== fleetBusinessId)
  )
    throw new ApiError(
      409,
      'FREIGHT_NOT_ACCEPTED',
      'Buyer must accept the displayed freight before a Fleet can claim this job',
    );
  if (price.source === 'PLATFORM_TARIFF') {
    const cargo = await client.query(
      'select * from app.consignments where id=$1 for share',
      [request.consignment_id],
    );
    if (
      !cargo.rows[0] ||
      cargoPriceFingerprint(cargo.rows[0]) !==
        price.pricing_snapshot?.cargoFingerprint
    )
      throw new ApiError(
        409,
        'PRICED_CARGO_CHANGED',
        'Cargo or gates differ from the buyer-approved platform price',
      );
    await client.query('select app.bind_platform_freight($1,$2)', [
      request.id,
      fleetBusinessId,
    ]);
  }
}
