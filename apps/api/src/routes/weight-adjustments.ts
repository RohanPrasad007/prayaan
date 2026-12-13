import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import {
  approveWeightAdjustmentSchema,
  disputeWeightAdjustmentSchema,
  proposeWeightAdjustmentSchema,
} from './weight-adjustment-schema.js';

const router = Router();
const uuid = z.uuid();

async function parties(consignmentId: string) {
  const found = await pool.query<{
    buyer_business_id: string;
    seller_business_id: string;
  }>(
    `select o.buyer_business_id,c.seller_business_id from app.consignments c
     join app.orders o on o.id=c.order_id where c.id=$1`,
    [consignmentId],
  );
  if (!found.rows[0])
    throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  return found.rows[0];
}

async function owner(
  actor: AuthedRequest['actor'],
  consignmentId: string,
  businessId: string,
) {
  const side = await parties(consignmentId);
  if (
    businessId !== side.buyer_business_id &&
    businessId !== side.seller_business_id
  ) {
    throw new ApiError(404, 'NOT_FOUND', 'Consignment party not found');
  }
  await requireBusiness(actor, businessId, undefined, true);
  return side;
}

router.get(
  '/consignments/:consignmentId/weight-adjustments',
  asyncRoute(async (request, response) => {
    const consignmentId = parse(uuid, request.params.consignmentId);
    const visible = await pool.query(
      'select id from app.consignments where id=$1',
      [consignmentId],
    );
    if (!visible.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    const agreements = await pool.query(
      `select * from app.weight_adjustment_agreements where consignment_id=$1
     order by proposed_at desc,id desc`,
      [consignmentId],
    );
    const events = await pool.query(
      `select * from app.weight_adjustment_events where agreement_id=any($1::uuid[])
     order by event_order`,
      [agreements.rows.map((row) => row.id)],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: agreements.rows.map((row) => ({
        ...row,
        events: events.rows.filter((event) => event.agreement_id === row.id),
      })),
    });
  }),
);

router.post(
  '/consignments/:consignmentId/weight-adjustments',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(proposeWeightAdjustmentSchema, request.body);
    const side = await owner(actor, consignmentId, input.businessId);
    const proposed = await transaction(async (client) => {
      await client.query(
        'select id from app.consignments where id=$1 for update',
        [consignmentId],
      );
      const event = await client.query(
        `select e.id,a.classification,a.baseline_kind from app.load_events e
       join app.load_weight_assessments a on a.load_event_id=e.id
       where e.id=$1 and e.consignment_id=$2`,
        [input.loadEventId, consignmentId],
      );
      if (
        !event.rows[0] ||
        event.rows[0].classification === 'EXACT' ||
        event.rows[0].baseline_kind === 'PROFILE_ALLOWANCE'
      ) {
        throw new ApiError(
          409,
          'VARIANCE_REQUIRED',
          'A measured nonzero variance is required. A profile capacity allowance cannot support a measured shortage or payment adjustment',
        );
      }
      const pending = await client.query(
        "select id from app.weight_adjustment_agreements where load_event_id=$1 and status='PROPOSED'",
        [input.loadEventId],
      );
      if (pending.rowCount)
        throw new ApiError(
          409,
          'ADJUSTMENT_PENDING',
          'Resolve the pending proposal first',
        );
      const version = await client.query<{ next: number }>(
        `select coalesce(max(version),0)::int+1 as next from app.weight_adjustment_agreements
       where load_event_id=$1`,
        [input.loadEventId],
      );
      const amount = BigInt(input.amountMinor);
      const created = await client.query(
        `insert into app.weight_adjustment_agreements
        (load_event_id,consignment_id,version,amount_minor,reason,proposed_by,buyer_approved_by,seller_approved_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
        [
          input.loadEventId,
          consignmentId,
          version.rows[0]!.next,
          amount.toString(),
          input.reason,
          actor.userId,
          input.businessId === side.buyer_business_id ? actor.userId : null,
          input.businessId === side.seller_business_id ? actor.userId : null,
        ],
      );
      await client.query(
        `insert into app.weight_adjustment_events (agreement_id,kind,actor_user_id,business_id,note)
       values ($1,'PROPOSED',$2,$3,$4)`,
        [created.rows[0].id, actor.userId, input.businessId, input.reason],
      );
      return created.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({
      data: proposed,
      notice: 'Proposal only. No payment or order amount changed.',
    });
  }),
);

router.post(
  '/consignments/:consignmentId/weight-adjustments/:agreementId/approve',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const agreementId = parse(uuid, request.params.agreementId);
    const input = parse(approveWeightAdjustmentSchema, request.body);
    const side = await owner(actor, consignmentId, input.businessId);
    const approved = await transaction(async (client) => {
      await client.query(
        'select id from app.consignments where id=$1 for update',
        [consignmentId],
      );
      const found = await client.query(
        `select * from app.weight_adjustment_agreements
       where id=$1 and consignment_id=$2 for update`,
        [agreementId, consignmentId],
      );
      const row = found.rows[0];
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Adjustment not found');
      const column =
        input.businessId === side.buyer_business_id
          ? 'buyer_approved_by'
          : 'seller_approved_by';
      if (row.status === 'CONFIRMED' && row[column] === actor.userId)
        return row;
      if (row.status !== 'PROPOSED')
        throw new ApiError(
          409,
          'ADJUSTMENT_CLOSED',
          'Proposal is no longer open',
        );
      if (row[column] && row[column] !== actor.userId) {
        throw new ApiError(
          409,
          'ADJUSTMENT_ALREADY_APPROVED',
          'Business owner already approved',
        );
      }
      if (row[column] === actor.userId) return row;
      const both = Boolean(
        column === 'buyer_approved_by'
          ? row.seller_approved_by
          : row.buyer_approved_by,
      );
      const superseded = both
        ? await client.query<{ id: string }>(
            `update app.weight_adjustment_agreements set status='SUPERSEDED'
       where load_event_id=$1 and status='CONFIRMED' returning id`,
            [row.load_event_id],
          )
        : null;
      const result = await client.query(
        `update app.weight_adjustment_agreements set ${column}=$2,
         status=case when $3 then 'CONFIRMED' else 'PROPOSED' end,
         confirmed_at=case when $3 then now() else null end where id=$1 returning *`,
        [agreementId, actor.userId, both],
      );
      await client.query(
        `insert into app.weight_adjustment_events (agreement_id,kind,actor_user_id,business_id)
       values ($1,'APPROVED',$2,$3)`,
        [agreementId, actor.userId, input.businessId],
      );
      if (both)
        await client.query(
          `insert into app.weight_adjustment_events (agreement_id,kind,actor_user_id,business_id)
       values ($1,'CONFIRMED',$2,$3)`,
          [agreementId, actor.userId, input.businessId],
        );
      for (const old of superseded?.rows ?? [])
        await client.query(
          `insert into app.weight_adjustment_events (agreement_id,kind,actor_user_id,business_id)
       values ($1,'SUPERSEDED',$2,$3)`,
          [old.id, actor.userId, input.businessId],
        );
      return result.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: approved,
      notice:
        'Commercial agreement record only. No payment or order amount changed.',
    });
  }),
);

router.post(
  '/consignments/:consignmentId/weight-adjustments/:agreementId/dispute',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const agreementId = parse(uuid, request.params.agreementId);
    const input = parse(disputeWeightAdjustmentSchema, request.body);
    await owner(actor, consignmentId, input.businessId);
    const disputed = await transaction(async (client) => {
      await client.query(
        'select id from app.consignments where id=$1 for update',
        [consignmentId],
      );
      const found = await client.query(
        `update app.weight_adjustment_agreements set status='DISPUTED'
       where id=$1 and consignment_id=$2 and status in ('PROPOSED','CONFIRMED') returning *`,
        [agreementId, consignmentId],
      );
      if (!found.rows[0])
        throw new ApiError(
          409,
          'ADJUSTMENT_CLOSED',
          'Adjustment is not open for dispute',
        );
      await client.query(
        `insert into app.weight_adjustment_events (agreement_id,kind,actor_user_id,business_id,note)
       values ($1,'DISPUTED',$2,$3,$4)`,
        [agreementId, actor.userId, input.businessId, input.note],
      );
      return found.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: disputed });
  }),
);

export default router;
