import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from '../http.js';
import { approveWeightPolicySchema, proposeWeightPolicySchema } from './weight-policy-schema.js';

const router = Router();
const uuid = z.uuid();
type Parties = { buyer_business_id: string; seller_business_id: string; status: string; order_id: string };

async function parties(consignmentId: string): Promise<Parties> {
  const result = await pool.query<Parties>(
    `select o.buyer_business_id,c.seller_business_id,c.status,c.order_id
     from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1`, [consignmentId]);
  if (!result.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  return result.rows[0];
}

async function authorizeParty(actor: (AuthedRequest)['actor'], side: Parties, businessId: string, owner = false) {
  if (![side.buyer_business_id, side.seller_business_id].includes(businessId)) {
    throw new ApiError(404, 'NOT_FOUND', 'Consignment party not found');
  }
  await requireBusiness(actor, businessId, undefined, owner);
}

router.get('/consignments/:consignmentId/weight-policies', asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const consignmentId = parse(uuid, request.params.consignmentId);
  const side = await parties(consignmentId);
  const membership = await pool.query(
    `select 1 from app.business_memberships m join app.businesses b on b.id=m.business_id
     where m.auth_user_id=$1 and m.status='ACTIVE' and b.status='ACTIVE'
       and (m.business_id=$2 or m.business_id=$3 or exists
         (select 1 from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
          where tc.consignment_id=$4 and t.owner_business_id=m.business_id)) limit 1`,
    [actor.userId, side.buyer_business_id, side.seller_business_id, consignmentId]);
  if (!membership.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Consignment party not found');
  const policies = await pool.query(
    `select * from app.consignment_weight_policies where consignment_id=$1 order by version desc`, [consignmentId]);
  response.setHeader('Cache-Control', 'no-store');
  response.json({ data: policies.rows, activePolicyId: policies.rows.find((row) => row.status === 'ACTIVE')?.id ?? null });
}));

router.post('/consignments/:consignmentId/weight-policies', asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const consignmentId = parse(uuid, request.params.consignmentId);
  const input = parse(proposeWeightPolicySchema, request.body);
  const side = await parties(consignmentId);
  await authorizeParty(actor, side, input.businessId, true);
  if (side.status === 'CANCELLED' || side.status === 'DELIVERED') {
    throw new ApiError(409, 'POLICY_CLOSED', 'Completed or cancelled consignment cannot receive a new tolerance');
  }
  const proposed = await transaction(async (client) => {
    await client.query('select id from app.consignments where id=$1 for update', [consignmentId]);
    const pending = await client.query(
      "select id from app.consignment_weight_policies where consignment_id=$1 and status='PENDING'", [consignmentId]);
    if (pending.rowCount) throw new ApiError(409, 'POLICY_PENDING', 'Resolve the pending policy before proposing another');
    const source = await client.query<{ commodity_id: string | null }>(
      `select distinct l.commodity_id from app.order_items i join app.product_lots l on l.id=i.lot_id
       where i.order_id=$1 and i.seller_business_id=$2`, [side.order_id, side.seller_business_id]);
    if (source.rows.length !== 1 || !source.rows[0]?.commodity_id) {
      throw new ApiError(409, 'COMMODITY_UNCONFIGURED', 'One reviewed commodity is required for a weight policy');
    }
    const next = await client.query<{ version: number }>(
      'select coalesce(max(version),0)::int+1 as version from app.consignment_weight_policies where consignment_id=$1',
      [consignmentId]);
    const result = await client.query(
      `insert into app.consignment_weight_policies
        (consignment_id,commodity_id,version,ordered_to_loaded_bp,loaded_to_unloaded_bp,
         proposed_by,buyer_approved_by,seller_approved_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
      [consignmentId, source.rows[0].commodity_id, next.rows[0]!.version,
        input.orderedToLoadedBp, input.loadedToUnloadedBp, actor.userId,
        input.businessId === side.buyer_business_id ? actor.userId : null,
        input.businessId === side.seller_business_id ? actor.userId : null],
    );
    return result.rows[0];
  });
  response.setHeader('Cache-Control', 'no-store');
  response.status(201).json({ data: proposed });
}));

router.post('/consignments/:consignmentId/weight-policies/:policyId/approve', asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const consignmentId = parse(uuid, request.params.consignmentId);
  const policyId = parse(uuid, request.params.policyId);
  const input = parse(approveWeightPolicySchema, request.body);
  const side = await parties(consignmentId);
  await authorizeParty(actor, side, input.businessId, true);
  const approved = await transaction(async (client) => {
    await client.query('select id from app.consignments where id=$1 for update', [consignmentId]);
    const found = await client.query(
      'select * from app.consignment_weight_policies where id=$1 and consignment_id=$2 for update',
      [policyId, consignmentId]);
    const row = found.rows[0];
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Policy not found');
    if (row.status !== 'PENDING') {
      if (row.status === 'ACTIVE' && (input.businessId === side.buyer_business_id
        ? row.buyer_approved_by : row.seller_approved_by) === actor.userId) return row;
      throw new ApiError(409, 'POLICY_CLOSED', 'Policy is no longer awaiting approval');
    }
    const column = input.businessId === side.buyer_business_id ? 'buyer_approved_by' : 'seller_approved_by';
    if (row[column] && row[column] !== actor.userId) {
      throw new ApiError(409, 'POLICY_ALREADY_APPROVED', 'This business already approved the proposal');
    }
    if (row[column] === actor.userId) return row;
    const both = Boolean(column === 'buyer_approved_by' ? row.seller_approved_by : row.buyer_approved_by);
    if (both) await client.query(
      "update app.consignment_weight_policies set status='SUPERSEDED' where consignment_id=$1 and status='ACTIVE'",
      [consignmentId]);
    const result = await client.query(
      `update app.consignment_weight_policies set ${column}=$2,
         status=case when $3 then 'ACTIVE' else 'PENDING' end,
         accepted_at=case when $3 then now() else null end where id=$1 returning *`,
      [policyId, actor.userId, both]);
    return result.rows[0];
  });
  response.setHeader('Cache-Control', 'no-store');
  response.json({ data: approved });
}));

export default router;
