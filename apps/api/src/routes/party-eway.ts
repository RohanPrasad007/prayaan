import { readEwayFile } from '../party-eway-file.js';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { storage } from '../storage.js';
import {
  ewayDecisionInputSchema,
  ewayBillInputSchema,
  ewayReviewInputSchema,
  ewayCancelInputSchema,
} from './party-eway-schema.js';

const router = Router();
const uuid = z.uuid();
const mimeExtensions = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const;
const evidenceStorage = () => storage(config.FLEET_DOCUMENT_BUCKET);

async function cargo(consignmentId: string) {
  const result = await pool.query<{
    seller_business_id: string;
    buyer_business_id: string;
    status: string;
  }>(
    `select c.seller_business_id,o.buyer_business_id,c.status from app.consignments c
     join app.orders o on o.id=c.order_id where c.id=$1`,
    [consignmentId],
  );
  if (!result.rows[0])
    throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  return result.rows[0];
}

async function viewable(actor: AuthedRequest['actor'], consignmentId: string) {
  const side = await cargo(consignmentId);
  const access = await pool.query(
    'select app.actor_eway_party_ok($1) as allowed,app.platform_role() as role',
    [consignmentId],
  );
  if (!access.rows[0]?.allowed && !access.rows[0]?.role) {
    throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  }
  return side;
}

router.get(
  '/consignments/:consignmentId/eway',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const side = await viewable(actor, id);
    const assigned = await pool.query(
      `select distinct t.owner_business_id as business_id,b.name,v.registration_number
       from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
       left join app.businesses b on b.id=t.owner_business_id
       left join app.vehicles v on v.id=t.planned_vehicle_id
       where tc.consignment_id=$1 and t.status<>'CANCELLED'`,
      [id],
    );
    const names = await pool.query(
      'select id,name from app.businesses where id=any($1::uuid[])',
      [[side.seller_business_id, side.buyer_business_id]],
    );
    const pickup = await pool.query(
      'select 1 from app.pickup_handoff_codes where consignment_id=$1 and consumed_at is not null limit 1',
      [id],
    );
    const decision = await pool.query(
      'select * from app.eway_decisions where consignment_id=$1',
      [id],
    );
    const bills = await pool.query(
      `select id,decision_version,bill_number,invoice_reference,issued_at,valid_until,vehicle_number,
      status,submitted_by,reviewed_by,review_note,reviewed_at,created_at
     from app.eway_bill_records where consignment_id=$1 order by created_at desc,id desc limit 50`,
      [id],
    );
    const events = await pool.query(
      `select id,bill_id,kind,actor_user_id,details,created_at from app.eway_events
     where consignment_id=$1 order by created_at desc,id desc limit 100`,
      [id],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        consignmentId: id,
        sellerBusinessId: side.seller_business_id,
        buyerBusinessId: side.buyer_business_id,
        consignmentStatus: side.status,
        pickupStarted: Boolean(pickup.rowCount),
        gateEnabled: config.EWAY_GATE_ENABLED,
        generators: [
          {
            businessId: side.seller_business_id,
            role: 'SELLER',
            name:
              names.rows.find((row) => row.id === side.seller_business_id)
                ?.name ?? null,
          },
          {
            businessId: side.buyer_business_id,
            role: 'BUYER',
            name:
              names.rows.find((row) => row.id === side.buyer_business_id)
                ?.name ?? null,
          },
          ...[
            ...new Map(
              assigned.rows.map((row) => [row.business_id, row]),
            ).values(),
          ].map((row) => ({
            businessId: row.business_id,
            role: 'TRANSPORTER',
            name: row.name ?? null,
          })),
        ],
        assignedVehicles: assigned.rows.flatMap((row) =>
          row.registration_number ? [String(row.registration_number)] : [],
        ),
        decision: decision.rows[0] ?? { applicability: 'UNDECIDED' },
        bills: bills.rows,
        events: events.rows,
        notice:
          'Party-supplied records and manual review are not government verification.',
      },
    });
  }),
);

router.put(
  '/consignments/:consignmentId/eway/decision',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(ewayDecisionInputSchema, request.body);
    const side = await cargo(id);
    await requireBusiness(actor, side.seller_business_id, undefined, true);
    if (side.status === 'CANCELLED')
      throw new ApiError(409, 'CONSIGNMENT_CLOSED', 'Consignment is cancelled');
    if (input.applicability === 'REQUIRED') {
      const expected =
        input.generatorRole === 'SELLER'
          ? side.seller_business_id
          : input.generatorRole === 'BUYER'
            ? side.buyer_business_id
            : null;
      if (expected && expected !== input.generatorBusinessId) {
        throw new ApiError(
          400,
          'GENERATOR_MISMATCH',
          'Generator business does not match its role',
        );
      }
      if (!expected) {
        const assigned = await pool.query(
          `select 1 from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
         where tc.consignment_id=$1 and t.owner_business_id=$2 and t.status<>'CANCELLED'`,
          [id, input.generatorBusinessId],
        );
        if (!assigned.rowCount)
          throw new ApiError(
            400,
            'GENERATOR_MISMATCH',
            'Transporter is not assigned',
          );
      }
    }
    const result = await transaction(async (client) => {
      const lockedCargo = await client.query(
        'select status from app.consignments where id=$1 for update',
        [id],
      );
      if (['CANCELLED', 'DELIVERED'].includes(lockedCargo.rows[0]?.status))
        throw new ApiError(
          409,
          'CONSIGNMENT_CLOSED',
          'Closed shipment decision cannot change',
        );
      const active = await client.query(
        `select 1 from app.pickup_handoff_codes where consignment_id=$1 and consumed_at is not null limit 1`,
        [id],
      );
      if (active.rowCount)
        throw new ApiError(
          409,
          'PICKUP_STARTED',
          'E-way decision cannot change after pickup',
        );
      const prior = await client.query(
        'select * from app.eway_decisions where consignment_id=$1 for update',
        [id],
      );
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== Number(prior.rows[0]?.version ?? 0)
      )
        throw new ApiError(
          409,
          'EWAY_DECISION_CHANGED',
          'The seller decision changed. Refresh before replacing it.',
        );
      const generatorId =
        input.applicability === 'REQUIRED' ? input.generatorBusinessId : null;
      const role =
        input.applicability === 'REQUIRED' ? input.generatorRole : null;
      const identifier =
        input.applicability === 'REQUIRED' ? input.generatorIdentifier : null;
      if (
        prior.rows[0] &&
        prior.rows[0].applicability === input.applicability &&
        prior.rows[0].reason === input.reason &&
        prior.rows[0].generator_business_id === generatorId &&
        prior.rows[0].generator_role === role &&
        prior.rows[0].generator_identifier === identifier
      )
        return prior.rows[0];
      await client.query(
        `update app.eway_bill_records set status='CANCELLED' where consignment_id=$1
       and status in ('UPLOAD_PENDING','PARTY_SUPPLIED','MANUALLY_REVIEWED')`,
        [id],
      );
      const saved = await client.query(
        `insert into app.eway_decisions (consignment_id,applicability,reason,generator_business_id,
        generator_role,generator_identifier,decided_by) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict(consignment_id) do update set applicability=excluded.applicability,
        reason=excluded.reason,generator_business_id=excluded.generator_business_id,
        generator_role=excluded.generator_role,generator_identifier=excluded.generator_identifier,
        decided_by=excluded.decided_by,version=app.eway_decisions.version+1,updated_at=now()
       returning *`,
        [
          id,
          input.applicability,
          input.reason,
          generatorId,
          role,
          identifier,
          actor.userId,
        ],
      );
      await client.query(
        `insert into app.eway_events(consignment_id,kind,actor_user_id,details)
       values ($1,'DECIDED',$2,$3)`,
        [
          id,
          actor.userId,
          JSON.stringify({
            version: saved.rows[0].version,
            applicability: input.applicability,
            reason: input.reason,
            generatorBusinessId: generatorId,
          }),
        ],
      );
      return saved.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);

router.post(
  '/consignments/:consignmentId/eway/upload-intents',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(ewayBillInputSchema, request.body);
    await cargo(id);
    const decision = await pool.query(
      'select * from app.eway_decisions where consignment_id=$1',
      [id],
    );
    const current = decision.rows[0];
    if (!current || current.applicability !== 'REQUIRED')
      throw new ApiError(
        409,
        'EWAY_DECISION_REQUIRED',
        'Required e-way decision missing',
      );
    if (
      input.expectedDecisionVersion !== undefined &&
      input.expectedDecisionVersion !== Number(current.version)
    )
      throw new ApiError(
        409,
        'EWAY_DECISION_CHANGED',
        'Refresh the decision before supplying evidence.',
      );
    await requireBusiness(actor, current.generator_business_id);
    if (
      new Date(input.validUntil) <= new Date() ||
      new Date(input.issuedAt) > new Date() ||
      new Date(input.issuedAt) >= new Date(input.validUntil)
    ) {
      throw new ApiError(
        400,
        'INVALID_VALIDITY',
        'Bill validity must be current and after issuance',
      );
    }
    const path = `documents/eway/${id}/${crypto.randomUUID()}.${mimeExtensions[input.mimeType]}`;
    const signed = await evidenceStorage().createSignedUploadUrl(path);
    if (signed.error || !signed.data)
      throw new ApiError(
        503,
        'STORAGE_UNAVAILABLE',
        'Could not create private upload',
      );
    const created = await transaction(async (client) => {
      const lockedConsignment = await client.query(
        'select status from app.consignments where id=$1 for update',
        [id],
      );
      const locked = await client.query(
        'select * from app.eway_decisions where consignment_id=$1 for update',
        [id],
      );
      if (
        !locked.rows[0] ||
        locked.rows[0].version !== current.version ||
        locked.rows[0].applicability !== 'REQUIRED'
      ) {
        throw new ApiError(
          409,
          'EWAY_DECISION_CHANGED',
          'Retry against the current decision',
        );
      }
      if (
        ['CANCELLED', 'DELIVERED'].includes(lockedConsignment.rows[0]?.status)
      )
        throw new ApiError(
          409,
          'CONSIGNMENT_CLOSED',
          'Consignment is cancelled',
        );
      await client.query(
        `update app.eway_bill_records set status='CANCELLED' where consignment_id=$1
       and status in ('UPLOAD_PENDING','PARTY_SUPPLIED','MANUALLY_REVIEWED')`,
        [id],
      );
      const bill = await client.query(
        `insert into app.eway_bill_records(consignment_id,decision_version,bill_number,invoice_reference,
        issued_at,valid_until,vehicle_number,evidence_path,evidence_mime,evidence_size,submitted_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
        [
          id,
          current.version,
          input.billNumber,
          input.invoiceReference,
          input.issuedAt,
          input.validUntil,
          input.vehicleNumber.toUpperCase(),
          path,
          input.mimeType,
          input.sizeBytes,
          actor.userId,
        ],
      );
      await client.query(
        `insert into app.eway_events(consignment_id,bill_id,kind,actor_user_id)
       values ($1,$2,'UPLOAD_STARTED',$3)`,
        [id, bill.rows[0].id, actor.userId],
      );
      return bill.rows[0].id as string;
    });
    response.status(201).json({
      data: {
        billId: created,
        signedUploadUrl: signed.data.signedUrl,
        token: signed.data.token,
        bucket: config.FLEET_DOCUMENT_BUCKET,
        status: 'UPLOAD_PENDING',
      },
    });
  }),
);

router.post(
  '/consignments/:consignmentId/eway/:billId/complete',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const billId = parse(uuid, request.params.billId);
    const result = await pool.query(
      'select * from app.eway_bill_records where id=$1 and consignment_id=$2',
      [billId, id],
    );
    const bill = result.rows[0];
    if (!bill) throw new ApiError(404, 'NOT_FOUND', 'Bill not found');
    if (bill.submitted_by !== actor.userId)
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Only submitter may complete upload',
      );
    if (!['UPLOAD_PENDING', 'PARTY_SUPPLIED'].includes(bill.status))
      throw new ApiError(
        409,
        'BILL_CLOSED',
        'Bill upload is no longer pending',
      );
    if (bill.status === 'UPLOAD_PENDING') {
      const info = await evidenceStorage().info(bill.evidence_path);
      if (!info.data || info.error)
        throw new ApiError(
          409,
          'UPLOAD_INCOMPLETE',
          'Uploaded evidence is unavailable',
        );
      if (
        info.data.size !== Number(bill.evidence_size) ||
        info.data.contentType !== bill.evidence_mime
      ) {
        throw new ApiError(
          400,
          'INVALID_DOCUMENT_FILE',
          'Uploaded file differs from intent',
        );
      }
    }
    const saved = await transaction(async (client) => {
      await client.query(
        'select id from app.consignments where id=$1 for update',
        [id],
      );
      const current = await client.query(
        'select * from app.eway_bill_records where id=$1 for update',
        [billId],
      );
      if (current.rows[0]?.status === 'PARTY_SUPPLIED') return current.rows[0];
      if (current.rows[0]?.status !== 'UPLOAD_PENDING')
        throw new ApiError(409, 'BILL_CLOSED', 'Bill is no longer pending');
      const decision = await client.query(
        'select version,applicability from app.eway_decisions where consignment_id=$1',
        [id],
      );
      if (
        decision.rows[0]?.applicability !== 'REQUIRED' ||
        decision.rows[0]?.version !== bill.decision_version
      ) {
        throw new ApiError(
          409,
          'EWAY_DECISION_CHANGED',
          'Decision changed during upload',
        );
      }
      const updated = await client.query(
        "update app.eway_bill_records set status='PARTY_SUPPLIED' where id=$1 returning *",
        [billId],
      );
      await client.query(
        `insert into app.eway_events(consignment_id,bill_id,kind,actor_user_id)
       values ($1,$2,'PARTY_SUPPLIED',$3)`,
        [id, billId, actor.userId],
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        billId,
        status: saved.status,
        provenance: 'PARTY_SUPPLIED',
        officiallyVerified: false,
      },
    });
  }),
);

export const reviewPartyEway = asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const id = parse(uuid, request.params.consignmentId);
  const billId = parse(uuid, request.params.billId);
  const input = parse(ewayReviewInputSchema, request.body);
  const role = await pool.query('select app.platform_role() as role');
  if (!role.rows[0]?.role)
    throw new ApiError(
      403,
      'PLATFORM_ACCESS_REQUIRED',
      'Platform staff required',
    );
  const saved = await transaction(async (client) => {
    await client.query(
      'select id from app.consignments where id=$1 for update',
      [id],
    );
    const found = await client.query(
      'select * from app.eway_bill_records where id=$1 and consignment_id=$2 for update',
      [billId, id],
    );
    const bill = found.rows[0];
    if (!bill) throw new ApiError(404, 'NOT_FOUND', 'Bill not found');
    if (bill.submitted_by === actor.userId)
      throw new ApiError(
        403,
        'SELF_REVIEW_FORBIDDEN',
        'Submitter cannot review',
      );
    const currentDecision = await client.query(
      'select version,applicability from app.eway_decisions where consignment_id=$1',
      [id],
    );
    if (
      currentDecision.rows[0]?.applicability !== 'REQUIRED' ||
      currentDecision.rows[0]?.version !== bill.decision_version
    )
      throw new ApiError(
        409,
        'EWAY_DECISION_CHANGED',
        'Bill is from a replaced applicability decision',
      );
    if (bill.status !== 'PARTY_SUPPLIED')
      throw new ApiError(
        409,
        'BILL_NOT_REVIEWABLE',
        'Bill is not awaiting review',
      );
    if (
      input.decision === 'MANUALLY_REVIEWED' &&
      new Date(bill.valid_until) <= new Date()
    ) {
      throw new ApiError(
        409,
        'EWAY_EXPIRED',
        'Expired bill cannot be reviewed as current',
      );
    }
    const updated = await client.query(
      `update app.eway_bill_records set status=$2,reviewed_by=$3,review_note=$4,reviewed_at=now()
       where id=$1 returning *`,
      [billId, input.decision, actor.userId, input.note],
    );
    await client.query(
      `insert into app.eway_events(consignment_id,bill_id,kind,actor_user_id,details)
       values ($1,$2,$3,$4,$5)`,
      [
        id,
        billId,
        input.decision,
        actor.userId,
        JSON.stringify({ note: input.note }),
      ],
    );
    return updated.rows[0];
  });
  response.setHeader('Cache-Control', 'private, no-store');
  response.json({
    data: { billId, status: saved.status, officiallyVerified: false },
  });
});

router.post(
  '/consignments/:consignmentId/eway/:billId/review',
  reviewPartyEway,
);

router.post(
  '/consignments/:consignmentId/eway/:billId/cancel',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const billId = parse(uuid, request.params.billId);
    const input = parse(ewayCancelInputSchema, request.body);
    const side = await cargo(id);
    const decision = await pool.query(
      'select generator_business_id from app.eway_decisions where consignment_id=$1',
      [id],
    );
    const actorBusiness = await pool.query(
      `select business_id from app.business_memberships where auth_user_id=$1 and status='ACTIVE'
     and business_id in ($2,$3)`,
      [
        actor.userId,
        side.seller_business_id,
        decision.rows[0]?.generator_business_id ?? side.seller_business_id,
      ],
    );
    if (!actorBusiness.rowCount)
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Seller or named generator required',
      );
    const saved = await transaction(async (client) => {
      await client.query(
        'select id from app.consignments where id=$1 for update',
        [id],
      );
      const bill = await client.query(
        'select status from app.eway_bill_records where id=$1 and consignment_id=$2 for update',
        [billId, id],
      );
      if (!bill.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Bill not found');
      if (bill.rows[0].status === 'CANCELLED') return bill.rows[0];
      if (bill.rows[0].status === 'REJECTED')
        throw new ApiError(
          409,
          'BILL_CLOSED',
          'Rejected bill is already closed',
        );
      const updated = await client.query(
        "update app.eway_bill_records set status='CANCELLED' where id=$1 returning *",
        [billId],
      );
      await client.query(
        `insert into app.eway_events(consignment_id,bill_id,kind,actor_user_id,details)
       values ($1,$2,'CANCELLED',$3,$4)`,
        [id, billId, actor.userId, JSON.stringify({ reason: input.reason })],
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: { billId, status: saved.status } });
  }),
);

router.get(
  '/consignments/:consignmentId/eway/:billId/download',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const billId = parse(uuid, request.params.billId);
    const format = parse(
      z.enum(['link', 'file']).default('link'),
      request.query.format,
    );
    await viewable(actor, id);
    const found = await pool.query(
      `select b.evidence_path,b.evidence_mime,b.evidence_size,b.status,b.valid_until,
       (select newest.id from app.eway_bill_records newest join app.eway_decisions d on d.consignment_id=newest.consignment_id and d.version=newest.decision_version where newest.consignment_id=b.consignment_id and newest.status<>'CANCELLED' order by newest.created_at desc,newest.id desc limit 1) as current_bill_id
       from app.eway_bill_records b where b.id=$1 and b.consignment_id=$2`,
      [billId, id],
    );
    if (!found.rows[0] || found.rows[0].status === 'UPLOAD_PENDING')
      throw new ApiError(404, 'NOT_FOUND', 'Evidence unavailable');
    const bill = found.rows[0];
    const usable = (row: typeof bill) =>
      row &&
      ['PARTY_SUPPLIED', 'MANUALLY_REVIEWED'].includes(row.status) &&
      new Date(row.valid_until).getTime() > Date.now() &&
      row.current_bill_id === billId;
    if (format === 'file' && !usable(bill))
      throw new ApiError(
        409,
        'EWAY_FILE_UNAVAILABLE',
        'This bill is expired, superseded, rejected or cancelled. Refresh the packet.',
      );
    const signed = await evidenceStorage().createSignedUrl(
      found.rows[0].evidence_path,
      300,
    );
    if (!signed.data || signed.error)
      throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Could not open evidence');
    response.setHeader('Cache-Control', 'private, no-store');
    if (format === 'file') {
      const file = await readEwayFile(
        signed.data.signedUrl,
        bill.evidence_mime,
        Number(bill.evidence_size),
      );
      await viewable(actor, id);
      const current = (
        await pool.query(
          `select b.status,b.valid_until,(select newest.id from app.eway_bill_records newest join app.eway_decisions d on d.consignment_id=newest.consignment_id and d.version=newest.decision_version where newest.consignment_id=b.consignment_id and newest.status<>'CANCELLED' order by newest.created_at desc,newest.id desc limit 1) as current_bill_id from app.eway_bill_records b where b.id=$1 and b.consignment_id=$2`,
          [billId, id],
        )
      ).rows[0];
      if (!usable(current))
        throw new ApiError(
          409,
          'EWAY_FILE_UNAVAILABLE',
          'Document changed or expired during download. Refresh the packet.',
        );
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader(
        'Content-Disposition',
        `attachment; filename="eway-${billId}.${file.extension}"`,
      );
      response.setHeader('Content-Type', file.mimeType);
      response.send(Buffer.from(file.bytes));
      return;
    }
    response.json({
      data: { signedReadUrl: signed.data.signedUrl, expiresInSeconds: 300 },
    });
  }),
);

export default router;
