import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { PoolClient } from 'pg';
import { encryptBankAccount, decryptBankAccount } from '../bank-crypto.js';
import { releaseDirectBankOrder } from '../direct-bank-release.js';
import { config } from '../config.js';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { idempotent } from '../idempotency.js';
import { storage } from '../storage.js';
import {
  beneficiaryInputSchema,
  bankInstructionInputSchema,
  bankReleaseInputSchema,
  beneficiaryAckSchema,
  payerClaimSchema,
  payeeConfirmSchema,
  paymentNoteSchema,
  paymentPartyNoteSchema,
  receiptIntentSchema,
} from './direct-bank-schema.js';

const router = Router();
const uuid = z.uuid();
const evidenceStorage = () => storage(config.FLEET_DOCUMENT_BUCKET);
const receiptExt = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const;

router.post(
  '/orders/:orderId/bank-release',
  idempotent('RELEASE_DIRECT_BANK_ORDER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const input = parse(bankReleaseInputSchema, request.body ?? {});
    const order = await pool.query(
      'select buyer_business_id from app.orders where id=$1',
      [orderId],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(
      actor,
      order.rows[0].buyer_business_id,
      undefined,
      true,
    );
    const released = await transaction((client) =>
      releaseDirectBankOrder(client, orderId, input.fleetBusinessId ?? null),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: released });
  }),
);

async function instructionForActor(id: string, actor: AuthedRequest['actor']) {
  const found = await pool.query(
    'select * from app.direct_bank_instructions where id=$1',
    [id],
  );
  const row = found.rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Instruction not found');
  const roles = await pool.query(
    `select business_id from app.business_memberships where auth_user_id=$1 and status='ACTIVE'
     and business_id in ($2,$3)`,
    [actor.userId, row.payer_business_id, row.payee_business_id],
  );
  if (!roles.rowCount)
    throw new ApiError(404, 'NOT_FOUND', 'Instruction not found');
  return row;
}

async function appendEvent(
  client: PoolClient,
  id: string,
  kind: string,
  actorId: string,
  businessId: string,
  details: Record<string, unknown> = {},
) {
  await client.query(
    `insert into app.direct_bank_events(instruction_id,kind,actor_user_id,business_id,details)
     values ($1,$2,$3,$4,$5)`,
    [id, kind, actorId, businessId, JSON.stringify(details)],
  );
}

router.put(
  '/businesses/:businessId/bank-beneficiary',
  idempotent('SET_BANK_BENEFICIARY'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.params.businessId);
    const input = parse(beneficiaryInputSchema, request.body);
    await requireBusiness(actor, businessId, undefined, true);
    const ciphertext = encryptBankAccount(input.accountNumber, businessId);
    const saved = await transaction(async (client) => {
      await client.query(
        'select id from app.businesses where id=$1 for update',
        [businessId],
      );
      const current = await client.query(
        'select * from app.bank_beneficiary_versions where business_id=$1 order by version desc limit 1',
        [businessId],
      );
      const existing = current.rows[0];
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== Number(existing?.version ?? 0)
      )
        throw new ApiError(
          409,
          'BANK_BENEFICIARY_CHANGED',
          'Beneficiary details changed. Refresh before replacing them.',
        );
      if (
        existing &&
        existing.account_holder === input.accountHolder &&
        existing.ifsc === input.ifsc &&
        decryptBankAccount(existing.account_ciphertext, businessId) ===
          input.accountNumber
      )
        return existing;
      const unresolved = await client.query(
        `select 1 from app.direct_bank_instructions where payee_business_id=$1
       and status in ('PAYER_CLAIMED','DISPUTED') limit 1`,
        [businessId],
      );
      if (unresolved.rowCount)
        throw new ApiError(
          409,
          'PAYMENT_RECONCILIATION_REQUIRED',
          'Resolve pending bank claims before changing beneficiary details',
        );
      const created = await client.query(
        `insert into app.bank_beneficiary_versions(business_id,version,account_holder,ifsc,
        account_last4,account_ciphertext,created_by) values ($1,$2,$3,$4,$5,$6,$7) returning *`,
        [
          businessId,
          (existing?.version ?? 0) + 1,
          input.accountHolder,
          input.ifsc,
          input.accountNumber.slice(-4),
          ciphertext,
          actor.userId,
        ],
      );
      const voided = await client.query(
        `update app.direct_bank_instructions set status='VOIDED',updated_at=now()
       where payee_business_id=$1 and status in ('INSTRUCTED','ACKNOWLEDGED') returning id`,
        [businessId],
      );
      for (const old of voided.rows)
        await appendEvent(client, old.id, 'VOIDED', actor.userId, businessId, {
          reason: 'BENEFICIARY_CHANGED',
          newBeneficiaryVersion: created.rows[0].version,
        });
      return created.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        businessId,
        version: saved.version,
        accountHolder: saved.account_holder,
        ifsc: saved.ifsc,
        accountLast4: saved.account_last4,
        updatedAt: saved.created_at,
      },
    });
  }),
);

router.get(
  '/businesses/:businessId/bank-beneficiary',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.params.businessId);
    await requireBusiness(actor, businessId, undefined, true);
    const found = await pool.query(
      'select * from app.bank_beneficiary_versions where business_id=$1 order by version desc limit 1',
      [businessId],
    );
    if (!found.rows[0])
      throw new ApiError(
        404,
        'BANK_BENEFICIARY_MISSING',
        'Bank beneficiary not configured',
      );
    const row = found.rows[0];
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        businessId,
        version: row.version,
        accountHolder: row.account_holder,
        ifsc: row.ifsc,
        accountNumber: decryptBankAccount(row.account_ciphertext, businessId),
        updatedAt: row.created_at,
      },
    });
  }),
);

router.post(
  '/consignments/:consignmentId/bank-instructions',
  idempotent('ISSUE_DIRECT_BANK_INSTRUCTION'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(bankInstructionInputSchema, request.body);
    const side = await pool.query(
      `select c.seller_business_id,c.order_id,o.buyer_business_id,o.version,o.status
       from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1`,
      [consignmentId],
    );
    if (!side.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(
      actor,
      side.rows[0].buyer_business_id,
      undefined,
      true,
    );
    const result = await transaction(async (client) => {
      // Match order release and pickup: always lock the order before cargo.
      const order = await client.query(
        'select * from app.orders where id=$1 for update',
        [side.rows[0].order_id],
      );
      const postReleaseFreight =
        input.purpose === 'FREIGHT' &&
        ['CONFIRMED', 'IN_TRANSIT', 'DELIVERY_PENDING_CONFIRMATION'].includes(
          order.rows[0]?.status,
        );
      if (
        !order.rows[0] ||
        (order.rows[0].status !== 'PLACED' && !postReleaseFreight)
      )
        throw new ApiError(
          409,
          'ORDER_NOT_PLACED',
          'A placed order is required',
        );
      const cargo = await client.query(
        'select order_id,seller_business_id,status from app.consignments where id=$1 for update',
        [consignmentId],
      );
      if (
        !cargo.rows[0] ||
        cargo.rows[0].order_id !== order.rows[0].id ||
        cargo.rows[0].seller_business_id !== side.rows[0].seller_business_id ||
        cargo.rows[0].status === 'CANCELLED'
      )
        throw new ApiError(
          409,
          'CONSIGNMENT_UNAVAILABLE',
          'Consignment changed or was cancelled',
        );
      if (postReleaseFreight) {
        const goods = await client.query(
          `select exists(select 1 from app.direct_bank_instructions i where i.consignment_id=$1 and i.purpose='GOODS' and i.status='PAYEE_CONFIRMED' and i.payer_business_id=$2 and i.payee_business_id=$3 and i.amount_minor=(select coalesce(sum(line_total_minor),0) from app.order_items where order_id=$4 and seller_business_id=$3)) as confirmed`,
          [
            consignmentId,
            order.rows[0].buyer_business_id,
            cargo.rows[0].seller_business_id,
            order.rows[0].id,
          ],
        );
        if (!goods.rows[0].confirmed)
          throw new ApiError(
            409,
            'BANK_GOODS_CREDIT_REQUIRED',
            'Current Seller goods credit is required before post-release carrier bank instructions.',
          );
        const started = await client.query(
          `select exists(select 1 from app.load_events where consignment_id=$1 and kind='LOAD')
           or exists(select 1 from app.pickup_handoff_codes where consignment_id=$1 and consumed_at is not null) as started`,
          [consignmentId],
        );
        if (
          !['PENDING', 'READY', 'ASSIGNED'].includes(cargo.rows[0].status) ||
          started.rows[0].started
        )
          throw new ApiError(
            409,
            'PICKUP_STARTED',
            'New carrier instructions are only available before pickup handover.',
          );
      }
      if (
        input.purpose === 'GOODS' &&
        order.rows[0].advance_schedule === 'UPFRONT_20_TOTAL'
      ) {
        const missing = await client.query(
          `select 1 from app.consignments c where c.order_id=$1 and c.status<>'CANCELLED' and not exists(select 1 from app.freight_estimates f where f.consignment_id=c.id and f.accepted_at is not null and f.superseded_at is null and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')) limit 1`,
          [order.rows[0].id],
        );
        if (missing.rowCount)
          throw new ApiError(
            409,
            'FREIGHT_NOT_ACCEPTED',
            'Approve all current freight prices before creating goods bank instructions. No transfer is required to accept prices.',
          );
      }
      let payeeId: string;
      let amount: bigint;
      let estimateId: string | null = null;
      if (input.purpose === 'GOODS') {
        const duplicates = await client.query(
          "select count(*)::int as count from app.consignments where order_id=$1 and seller_business_id=$2 and status<>'CANCELLED'",
          [side.rows[0].order_id, side.rows[0].seller_business_id],
        );
        if (duplicates.rows[0].count !== 1)
          throw new ApiError(
            409,
            'SELLER_ALLOCATION_AMBIGUOUS',
            'Goods amount cannot be allocated across multiple seller consignments',
          );
        const goods = await client.query(
          `select coalesce(sum(line_total_minor),0)::text as amount from app.order_items
           where order_id=$1 and seller_business_id=$2`,
          [side.rows[0].order_id, side.rows[0].seller_business_id],
        );
        amount = BigInt(goods.rows[0].amount);
        payeeId = side.rows[0].seller_business_id;
      } else {
        const estimate = await client.query(
          `select id,carrier_business_id,amount_minor from app.freight_estimates
           where consignment_id=$1 and accepted_at is not null and superseded_at is null
            and source in ('CARRIER_QUOTE','PLATFORM_TARIFF') order by accepted_at desc,id desc limit 1`,
          [consignmentId],
        );
        if (!estimate.rows[0]?.carrier_business_id)
          throw new ApiError(
            409,
            'FREIGHT_NOT_ACCEPTED',
            'Accepted freight and a selected Fleet are required before issuing the carrier payment instruction',
          );
        payeeId = estimate.rows[0].carrier_business_id;
        amount = BigInt(estimate.rows[0].amount_minor);
        estimateId = estimate.rows[0].id;
      }
      if (amount <= 0n)
        throw new ApiError(
          409,
          'PAYMENT_AMOUNT_UNAVAILABLE',
          'Positive amount required',
        );
      if (payeeId === order.rows[0].buyer_business_id)
        throw new ApiError(
          409,
          'SELF_PAYMENT_FORBIDDEN',
          'Payer and payee must differ',
        );
      const beneficiary = await client.query(
        'select * from app.bank_beneficiary_versions where business_id=$1 order by version desc limit 1',
        [payeeId],
      );
      if (!beneficiary.rows[0])
        throw new ApiError(
          409,
          'BANK_BENEFICIARY_MISSING',
          'Payee must configure bank beneficiary',
        );
      const current = await client.query(
        `select * from app.direct_bank_instructions where consignment_id=$1 and purpose=$2
         and status not in ('VOIDED','REVERSED') for update`,
        [consignmentId, input.purpose],
      );
      const old = current.rows[0];
      if (
        old &&
        old.amount_minor === amount.toString() &&
        old.payee_business_id === payeeId &&
        old.beneficiary_version_id === beneficiary.rows[0].id &&
        (old.order_version === order.rows[0].version ||
          (postReleaseFreight && old.order_version < order.rows[0].version)) &&
        old.freight_estimate_id === estimateId
      )
        return old;
      if (old && !['INSTRUCTED', 'ACKNOWLEDGED'].includes(old.status)) {
        throw new ApiError(
          409,
          'PAYMENT_RECONCILIATION_REQUIRED',
          'Resolve existing payment before a revised instruction',
        );
      }
      if (old) {
        await client.query(
          "update app.direct_bank_instructions set status='VOIDED',updated_at=now() where id=$1",
          [old.id],
        );
        await appendEvent(
          client,
          old.id,
          'VOIDED',
          actor.userId,
          order.rows[0].buyer_business_id,
          { reason: 'COMMERCIAL_REVISION' },
        );
      }
      const created = await client.query(
        `insert into app.direct_bank_instructions(consignment_id,purpose,payer_business_id,payee_business_id,
          beneficiary_version_id,amount_minor,order_version,freight_estimate_id,payment_reference,created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
        [
          consignmentId,
          input.purpose,
          order.rows[0].buyer_business_id,
          payeeId,
          beneficiary.rows[0].id,
          amount.toString(),
          order.rows[0].version,
          estimateId,
          `VT-${randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`,
          actor.userId,
        ],
      );
      await appendEvent(
        client,
        created.rows[0].id,
        'INSTRUCTED',
        actor.userId,
        order.rows[0].buyer_business_id,
        {
          amountMinor: amount.toString(),
          beneficiaryVersion: beneficiary.rows[0].version,
          orderVersion: order.rows[0].version,
          freightEstimateId: estimateId,
        },
      );
      return created.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({
      data: {
        id: result.id,
        status: result.status,
        paymentReference: result.payment_reference,
        amountMinor: String(result.amount_minor),
        currency: result.currency,
        purpose: result.purpose,
        payerBusinessId: result.payer_business_id,
        payeeBusinessId: result.payee_business_id,
      },
    });
  }),
);

router.get(
  '/consignments/:consignmentId/bank-instructions',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const selectedBusinessId =
      request.query.businessId === undefined
        ? null
        : parse(uuid, request.query.businessId);
    if (selectedBusinessId) await requireBusiness(actor, selectedBusinessId);
    const side = await pool.query(
      `select c.seller_business_id,o.buyer_business_id from app.consignments c
     join app.orders o on o.id=c.order_id where c.id=$1`,
      [consignmentId],
    );
    if (!side.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    const rows = await pool.query(
      `select i.*,b.account_holder,b.ifsc,b.account_last4,b.account_ciphertext,b.version as beneficiary_version
     from app.direct_bank_instructions i join app.bank_beneficiary_versions b on b.id=i.beneficiary_version_id
     where i.consignment_id=$1 order by i.created_at desc,i.id desc limit 50`,
      [consignmentId],
    );
    const authorized = await pool.query(
      `select 1 from app.business_memberships where auth_user_id=$1 and status='ACTIVE'
     and business_id=any($2::uuid[])`,
      [
        actor.userId,
        [
          side.rows[0].buyer_business_id,
          side.rows[0].seller_business_id,
          ...rows.rows.map((row) => row.payee_business_id),
        ],
      ],
    );
    if (!authorized.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    if (
      selectedBusinessId &&
      ![
        side.rows[0].buyer_business_id,
        side.rows[0].seller_business_id,
        ...rows.rows.map((row) => row.payee_business_id),
      ].includes(selectedBusinessId)
    )
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: rows.rows
        .filter(
          (row) =>
            !selectedBusinessId ||
            [row.payer_business_id, row.payee_business_id].includes(
              selectedBusinessId,
            ),
        )
        .map((row) => ({
          consignmentId: row.consignment_id,
          id: row.id,
          purpose: row.purpose,
          paymentReference: row.payment_reference,
          status: row.status,
          amountMinor: String(row.amount_minor),
          currency: row.currency,
          payerBusinessId: row.payer_business_id,
          payeeBusinessId: row.payee_business_id,
          orderVersion: row.order_version,
          freightEstimateId: row.freight_estimate_id,
          beneficiary: {
            version: row.beneficiary_version,
            accountHolder: row.account_holder,
            ifsc: row.ifsc,
            accountNumber: decryptBankAccount(
              row.account_ciphertext,
              row.payee_business_id,
            ),
            accountLast4: row.account_last4,
          },
          claimedUtr: row.claimed_utr,
          claimedAmountMinor:
            row.claimed_amount_minor === null
              ? null
              : String(row.claimed_amount_minor),
          confirmedAmountMinor:
            row.confirmed_amount_minor === null
              ? null
              : String(row.confirmed_amount_minor),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
    });
  }),
);

router.get(
  '/bank-instructions/:instructionId/events',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    await instructionForActor(id, actor);
    const events = await pool.query(
      `select id,kind,actor_user_id,business_id,details,created_at from app.direct_bank_events
     where instruction_id=$1 order by created_at,id`,
      [id],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: events.rows });
  }),
);

router.post(
  '/bank-instructions/:instructionId/acknowledge-beneficiary',
  idempotent('ACKNOWLEDGE_BANK_BENEFICIARY'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(beneficiaryAckSchema, request.body);
    const instruction = await instructionForActor(id, actor);
    await requireBusiness(
      actor,
      instruction.payer_business_id,
      undefined,
      true,
    );
    const saved = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.direct_bank_instructions where id=$1 for update',
        [id],
      );
      const current = found.rows[0];
      if (current.status !== 'INSTRUCTED')
        throw new ApiError(
          409,
          'INSTRUCTION_NOT_ACKNOWLEDGEABLE',
          'Instruction is no longer awaiting acknowledgement',
        );
      const latest = await client.query(
        `select id from app.bank_beneficiary_versions where business_id=$1 order by version desc limit 1`,
        [current.payee_business_id],
      );
      if (latest.rows[0]?.id !== current.beneficiary_version_id) {
        throw new ApiError(
          409,
          'BANK_BENEFICIARY_CHANGED',
          'Payee bank details changed; request a new instruction',
        );
      }
      const updated = await client.query(
        "update app.direct_bank_instructions set status='ACKNOWLEDGED',updated_at=now() where id=$1 returning *",
        [id],
      );
      await appendEvent(
        client,
        id,
        'BENEFICIARY_ACKNOWLEDGED',
        actor.userId,
        current.payer_business_id,
        { verificationMethod: input.verificationMethod, note: input.note },
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: { id, status: saved.status } });
  }),
);

router.post(
  '/bank-instructions/:instructionId/receipt-upload-intents',
  idempotent('BANK_RECEIPT_UPLOAD_INTENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(receiptIntentSchema, request.body);
    const instruction = await instructionForActor(id, actor);
    await requireBusiness(
      actor,
      instruction.payer_business_id,
      undefined,
      true,
    );
    if (instruction.status !== 'ACKNOWLEDGED')
      throw new ApiError(
        409,
        'INSTRUCTION_NOT_CLAIMABLE',
        'Acknowledge current details first',
      );
    const path = `payments/${id}/${actor.userId}/${randomUUID()}.${receiptExt[input.mimeType]}`;
    const signed = await evidenceStorage().createSignedUploadUrl(path);
    if (!signed.data || signed.error)
      throw new ApiError(
        503,
        'STORAGE_UNAVAILABLE',
        'Could not create receipt upload',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({
      data: {
        storagePath: path,
        signedUploadUrl: signed.data.signedUrl,
        token: signed.data.token,
        bucket: config.FLEET_DOCUMENT_BUCKET,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
      },
    });
  }),
);

router.post(
  '/bank-instructions/:instructionId/claim',
  idempotent('CLAIM_DIRECT_BANK_PAYMENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(payerClaimSchema, request.body);
    const instruction = await instructionForActor(id, actor);
    await requireBusiness(
      actor,
      instruction.payer_business_id,
      undefined,
      true,
    );
    if (new Date(input.paidAt) > new Date())
      throw new ApiError(
        400,
        'INVALID_PAYMENT_TIME',
        'Payment time cannot be in the future',
      );
    if (input.receiptPath) {
      if (!input.receiptPath.startsWith(`payments/${id}/${actor.userId}/`)) {
        throw new ApiError(
          400,
          'INVALID_RECEIPT_PATH',
          'Receipt path does not belong to this claim',
        );
      }
      const info = await evidenceStorage().info(input.receiptPath);
      if (
        !info.data ||
        info.error ||
        info.data.size !== input.receiptSizeBytes ||
        info.data.contentType !== input.receiptMime
      ) {
        throw new ApiError(
          409,
          'RECEIPT_INCOMPLETE',
          'Private receipt upload is missing or differs from intent',
        );
      }
    }
    const saved = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.direct_bank_instructions where id=$1 for update',
        [id],
      );
      const current = found.rows[0];
      if (current.status !== 'ACKNOWLEDGED')
        throw new ApiError(
          409,
          'INSTRUCTION_NOT_CLAIMABLE',
          'Instruction is not awaiting a payer claim',
        );
      if (BigInt(input.amountMinor) !== BigInt(current.amount_minor)) {
        throw new ApiError(
          409,
          'PAYMENT_AMOUNT_MISMATCH',
          'Claimed amount differs from instruction',
        );
      }
      const updated = await client.query(
        `update app.direct_bank_instructions set status='PAYER_CLAIMED',claimed_utr=$2,
          claimed_amount_minor=$3,updated_at=now() where id=$1 returning *`,
        [id, input.utr, input.amountMinor],
      );
      await appendEvent(
        client,
        id,
        'PAYER_CLAIMED',
        actor.userId,
        current.payer_business_id,
        {
          utr: input.utr,
          amountMinor: input.amountMinor,
          paidAt: input.paidAt,
          receiptPath: input.receiptPath ?? null,
        },
      );
      return updated.rows[0];
    }).catch((error: unknown) => {
      if (
        typeof error === 'object' &&
        error !== null &&
        'constraint' in error &&
        error.constraint === 'direct_bank_payer_utr'
      ) {
        throw new ApiError(
          409,
          'PAYMENT_REFERENCE_ALREADY_CLAIMED',
          'This UTR is already claimed by this payer',
        );
      }
      throw error;
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        id,
        status: saved.status,
        notice: 'Payer claim only. Bank credit is not confirmed.',
      },
    });
  }),
);

router.post(
  '/bank-instructions/:instructionId/confirm-credit',
  idempotent('CONFIRM_DIRECT_BANK_CREDIT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(payeeConfirmSchema, request.body);
    const instruction = await instructionForActor(id, actor);
    await requireBusiness(
      actor,
      instruction.payee_business_id,
      undefined,
      true,
    );
    if (new Date(input.creditedAt) > new Date())
      throw new ApiError(
        400,
        'INVALID_CREDIT_TIME',
        'Credit time cannot be in the future',
      );
    const saved = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.direct_bank_instructions where id=$1 for update',
        [id],
      );
      const current = found.rows[0];
      if (current.status !== 'PAYER_CLAIMED')
        throw new ApiError(
          409,
          'CREDIT_NOT_CONFIRMABLE',
          'A payer claim is required first',
        );
      if (
        input.utr !== current.claimed_utr ||
        BigInt(input.creditedAmountMinor) !== BigInt(current.amount_minor)
      ) {
        throw new ApiError(
          409,
          'CREDIT_MISMATCH',
          'Credit must match the recorded UTR and exact amount',
        );
      }
      const updated = await client.query(
        `update app.direct_bank_instructions set status='PAYEE_CONFIRMED',
          confirmed_amount_minor=$2,updated_at=now() where id=$1 returning *`,
        [id, input.creditedAmountMinor],
      );
      await appendEvent(
        client,
        id,
        'PAYEE_CONFIRMED',
        actor.userId,
        current.payee_business_id,
        {
          utr: input.utr,
          amountMinor: input.creditedAmountMinor,
          creditedAt: input.creditedAt,
          statementChecked: true,
          note: input.note,
        },
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        id,
        status: saved.status,
        confirmedAmountMinor: String(saved.confirmed_amount_minor),
      },
    });
  }),
);

router.post(
  '/bank-instructions/:instructionId/dispute',
  idempotent('DISPUTE_DIRECT_BANK_PAYMENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(paymentPartyNoteSchema, request.body);
    const instruction = await instructionForActor(id, actor);
    const side = await pool.query(
      `select business_id from app.business_memberships where auth_user_id=$1 and status='ACTIVE'
       and role='OWNER' and business_id in ($2,$3) and ($4::uuid is null or business_id=$4)
       order by case when business_id=$2 then 0 else 1 end limit 1`,
      [
        actor.userId,
        instruction.payer_business_id,
        instruction.payee_business_id,
        input.businessId ?? null,
      ],
    );
    const businessId = side.rows[0]?.business_id;
    if (!businessId)
      throw new ApiError(403, 'FORBIDDEN', 'Payment party required');
    await requireBusiness(actor, businessId, undefined, true);
    const saved = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.direct_bank_instructions where id=$1 for update',
        [id],
      );
      if (
        !found.rows[0] ||
        ['VOIDED', 'REVERSED', 'DISPUTED'].includes(found.rows[0].status)
      ) {
        throw new ApiError(
          409,
          'INSTRUCTION_CLOSED',
          'Payment cannot be disputed in its current state',
        );
      }
      const updated = await client.query(
        "update app.direct_bank_instructions set status='DISPUTED',updated_at=now() where id=$1 returning *",
        [id],
      );
      await appendEvent(client, id, 'DISPUTED', actor.userId, businessId, {
        note: input.note,
        previousStatus: found.rows[0].status,
      });
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: { id, status: saved.status } });
  }),
);

router.post(
  '/bank-instructions/:instructionId/withdraw-dispute',
  idempotent('WITHDRAW_BANK_DISPUTE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(paymentPartyNoteSchema, request.body);
    await instructionForActor(id, actor);
    const saved = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.direct_bank_instructions where id=$1 for update',
        [id],
      );
      const current = found.rows[0];
      if (current?.status !== 'DISPUTED')
        throw new ApiError(
          409,
          'PAYMENT_NOT_DISPUTED',
          'No open dispute to withdraw',
        );
      const latest = await client.query(
        `select business_id,details->>'previousStatus' as previous_status
         from app.direct_bank_events where instruction_id=$1 and kind='DISPUTED'
         order by created_at desc,id desc limit 1`,
        [id],
      );
      const reportingBusiness = latest.rows[0]?.business_id;
      if (input.businessId && input.businessId !== reportingBusiness)
        throw new ApiError(
          403,
          'FORBIDDEN',
          'Only the reporting business can withdraw this dispute',
        );
      if (!reportingBusiness)
        throw new ApiError(
          409,
          'DISPUTE_HISTORY_MISSING',
          'Dispute cannot be resolved',
        );
      await requireBusiness(actor, reportingBusiness, undefined, true, client);
      const next = latest.rows[0]?.previous_status;
      if (
        ![
          'INSTRUCTED',
          'ACKNOWLEDGED',
          'PAYER_CLAIMED',
          'PAYEE_CONFIRMED',
        ].includes(next)
      ) {
        throw new ApiError(
          409,
          'DISPUTE_HISTORY_MISSING',
          'Prior payment state is unavailable',
        );
      }
      const updated = await client.query(
        'update app.direct_bank_instructions set status=$2,updated_at=now() where id=$1 returning *',
        [id, next],
      );
      await appendEvent(
        client,
        id,
        'DISPUTE_WITHDRAWN',
        actor.userId,
        reportingBusiness,
        { note: input.note, restoredStatus: next },
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: { id, status: saved.status } });
  }),
);

router.post(
  '/bank-instructions/:instructionId/record-reversal',
  idempotent('REVERSE_DIRECT_BANK_CREDIT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    const input = parse(paymentNoteSchema, request.body);
    const instruction = await instructionForActor(id, actor);
    await requireBusiness(
      actor,
      instruction.payee_business_id,
      undefined,
      true,
    );
    const saved = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.direct_bank_instructions where id=$1 for update',
        [id],
      );
      const current = found.rows[0];
      if (
        !current?.confirmed_amount_minor ||
        !['PAYEE_CONFIRMED', 'DISPUTED'].includes(current.status)
      ) {
        throw new ApiError(
          409,
          'CREDIT_NOT_REVERSIBLE',
          'A confirmed bank credit is required',
        );
      }
      const updated = await client.query(
        "update app.direct_bank_instructions set status='REVERSED',updated_at=now() where id=$1 returning *",
        [id],
      );
      await appendEvent(
        client,
        id,
        'REVERSED',
        actor.userId,
        current.payee_business_id,
        {
          amountMinor: String(current.confirmed_amount_minor),
          note: input.note,
        },
      );
      return updated.rows[0];
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        id,
        status: saved.status,
        notice: 'Recorded payee-reported reversal; not bank-verified.',
      },
    });
  }),
);

router.get(
  '/bank-instructions/:instructionId/receipt',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.instructionId);
    await instructionForActor(id, actor);
    const found = await pool.query(
      `select details->>'receiptPath' as path from app.direct_bank_events
     where instruction_id=$1 and kind='PAYER_CLAIMED' order by created_at desc,id desc limit 1`,
      [id],
    );
    const path = found.rows[0]?.path;
    if (!path)
      throw new ApiError(
        404,
        'RECEIPT_UNAVAILABLE',
        'No receipt was submitted',
      );
    const signed = await evidenceStorage().createSignedUrl(path, 300);
    if (!signed.data || signed.error)
      throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Could not open receipt');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: { signedReadUrl: signed.data.signedUrl, expiresInSeconds: 300 },
    });
  }),
);

export default router;
