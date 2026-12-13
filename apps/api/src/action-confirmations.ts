import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { Router } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { config } from './config.js';
import { pool, transaction } from './db.js';
import { sendEmailOtp } from './email-otp-delivery.js';
import {
  ApiError,
  type Actor,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from './http.js';
import { contextualLogger } from './logging.js';

const router = Router();
const uuid = z.uuid();
type Action = 'ACCEPT_OFFER' | 'CONFIRM_DELIVERY';
const action = z.enum(['ACCEPT_OFFER', 'CONFIRM_DELIVERY']);

function hash(id: string, code: string): string {
  return createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(`${id}:${code}`)
    .digest('hex');
}

async function resourceVersion(
  actor: Actor,
  kind: Action,
  id: string,
): Promise<number> {
  if (kind === 'ACCEPT_OFFER') {
    const result = await pool.query(
      'select seller_business_id,buyer_business_id,proposed_by_business_id,status,version,valid_until from app.offers where id=$1',
      [id],
    );
    const offer = result.rows[0];
    if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
    const responder =
      offer.proposed_by_business_id === offer.seller_business_id
        ? offer.buyer_business_id
        : offer.seller_business_id;
    await requireBusiness(actor, responder);
    if (
      !['OPEN', 'COUNTERED'].includes(offer.status) ||
      new Date(offer.valid_until) <= new Date()
    )
      throw new ApiError(409, 'OFFER_CLOSED', 'Offer is not open');
    return Number(offer.version);
  }
  const tripResource = await pool.query(
    'select status,version from app.trips where id=$1',
    [id],
  );
  if (!tripResource.rows[0]) {
    const consignment = await pool.query(
      `select c.status,c.version,o.buyer_business_id,t.status as trip_status,
         sd.status as seller_dispatch_status,
         (exists(select 1 from app.pool_route_revisions pr where pr.trip_id=t.id) or exists(select 1 from app.trip_consignments sc join app.consignment_split_plans sp on sp.consignment_id=sc.consignment_id and sp.status='ACTIVE' where sc.trip_id=t.id)) as pooled_route
       from app.consignments c join app.orders o on o.id=c.order_id
       left join app.trip_consignments tc on tc.consignment_id=c.id
       left join app.trips t on t.id=tc.trip_id
       left join app.seller_dispatches sd on sd.consignment_id=c.id where c.id=$1`,
      [id],
    );
    const row = consignment.rows[0];
    if (!row)
      throw new ApiError(404, 'NOT_FOUND', 'Delivery resource not found');
    await requireBusiness(actor, row.buyer_business_id, 'BUYER');
    if (row.seller_dispatch_status !== 'DELIVERY_PENDING_CONFIRMATION')
      throw new ApiError(
        409,
        'DELIVERY_PIN_REQUIRED',
        'Carrier receipt is completed by successful Buyer PIN verification, without another email action.',
      );
    if (
      row.status !== 'DELIVERY_PENDING_CONFIRMATION' ||
      (row.trip_status !== 'DELIVERY_PENDING_CONFIRMATION' &&
        !(row.trip_status === 'IN_PROGRESS' && row.pooled_route) &&
        row.seller_dispatch_status !== 'DELIVERY_PENDING_CONFIRMATION')
    ) {
      throw new ApiError(
        409,
        'INVALID_TRIP_STATE',
        'Delivery is not pending confirmation',
      );
    }
    return Number(row.version);
  }
  const buyers = await pool.query(
    `select distinct o.buyer_business_id from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
     join app.orders o on o.id=c.order_id where tc.trip_id=$1`,
    [id],
  );
  if (buyers.rowCount !== 1)
    throw new ApiError(
      409,
      'MULTI_BUYER_CONFIRMATION',
      'Trip needs consignment-level confirmation',
    );
  await requireBusiness(actor, buyers.rows[0].buyer_business_id, 'BUYER');
  throw new ApiError(
    409,
    'DELIVERY_PIN_REQUIRED',
    'Carrier receipt is completed by successful Buyer PIN verification, without another email action.',
  );
}

router.post(
  '/action-confirmations',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    if (!actor.email)
      throw new ApiError(
        403,
        'VERIFIED_EMAIL_REQUIRED',
        'A verified email is required for action confirmation',
      );
    const input = parse(z.object({ action, resourceId: uuid }), request.body);
    const version = await resourceVersion(
      actor,
      input.action,
      input.resourceId,
    );
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const created = await transaction(async (client) => {
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`action-confirmation:${actor.userId}`],
      );
      const recent = await client.query(
        `select count(*)::int as total, count(*) filter (where created_at > now()-interval '1 minute')::int as last_minute
       from app.action_confirmations where actor_user_id=$1 and created_at > now()-interval '1 hour'`,
        [actor.userId],
      );
      if (recent.rows[0].total >= 10 || recent.rows[0].last_minute >= 1)
        throw new ApiError(
          429,
          'CONFIRMATION_RATE_LIMIT',
          'Please wait before requesting another code',
        );
      const id = randomUUID();
      await client.query(
        `insert into app.action_confirmations (id,actor_user_id,action,resource_id,resource_version,code_hash,expires_at)
       values ($1,$2,$3,$4,$5,$6,now()+interval '5 minutes')`,
        [
          id,
          actor.userId,
          input.action,
          input.resourceId,
          version,
          hash(id, code),
        ],
      );
      return id;
    });
    try {
      if (config.EMAIL_OTP_MODE === 'smtp') {
        const receipt = await sendEmailOtp(
          actor.email,
          code,
          {
            host: config.SMTP_HOST!,
            port: config.SMTP_PORT!,
            user: config.SMTP_USER!,
            password: config.SMTP_PASSWORD!,
            from: config.SMTP_FROM!,
          },
          'action confirmation',
        );
        contextualLogger().info(
          {
            event: 'ACTION_OTP_ACCEPTED',
            provider: 'smtp',
            providerMessageId: receipt?.messageId,
            confirmationId: created,
          },
          'Action confirmation email accepted by provider',
        );
      } else {
        throw new Error('EMAIL_DELIVERY_DISABLED');
      }
    } catch {
      await pool.query(
        'update app.action_confirmations set expires_at=now() where id=$1 and actor_user_id=$2',
        [created, actor.userId],
      );
      contextualLogger().error(
        {
          event: 'ACTION_OTP_FAILED',
          provider: 'smtp',
          confirmationId: created,
        },
        'Action confirmation email delivery failed',
      );
      throw new ApiError(
        503,
        'OTP_DELIVERY_UNAVAILABLE',
        'Confirmation code could not be sent',
      );
    }
    response.status(201).json({
      data: {
        confirmationId: created,
        expiresInSeconds: 300,
        action: input.action,
        resourceId: input.resourceId,
        resourceVersion: version,
      },
    });
  }),
);

router.post(
  '/action-confirmations/:confirmationId/verify',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.confirmationId);
    const input = parse(
      z.object({ code: z.string().regex(/^\d{6}$/) }),
      request.body,
    );
    const verified = await transaction(async (client) => {
      const found = await client.query(
        'select * from app.action_confirmations where id=$1 and actor_user_id=$2 for update',
        [id, actor.userId],
      );
      const row = found.rows[0];
      if (
        !row ||
        row.consumed_at ||
        row.verified_at ||
        row.attempts >= 3 ||
        new Date(row.expires_at) <= new Date()
      )
        throw new ApiError(
          403,
          'INVALID_CONFIRMATION',
          'Invalid or expired confirmation',
        );
      const actual = Buffer.from(hash(id, input.code), 'hex');
      const expected = Buffer.from(row.code_hash, 'hex');
      if (
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      ) {
        await client.query(
          'update app.action_confirmations set attempts=attempts+1 where id=$1',
          [id],
        );
        return false;
      }
      await client.query(
        'update app.action_confirmations set verified_at=now() where id=$1',
        [id],
      );
      return true;
    });
    if (!verified)
      throw new ApiError(
        403,
        'INVALID_CONFIRMATION',
        'Invalid or expired confirmation',
      );
    response.json({ data: { verified: true } });
  }),
);

export async function consumeActionConfirmation(
  client: PoolClient,
  actor: Actor,
  id: string | undefined,
  kind: Action,
  resourceId: string,
  version: number,
): Promise<void> {
  if (!id) {
    if (config.NODE_ENV === 'production')
      throw new ApiError(
        403,
        'CONFIRMATION_REQUIRED',
        'Email confirmation required',
      );
    return;
  }
  const parsed = uuid.safeParse(id);
  if (!parsed.success)
    throw new ApiError(400, 'INVALID_CONFIRMATION', 'Invalid confirmation ID');
  const result = await client.query(
    `update app.action_confirmations set consumed_at=now()
     where id=$1 and actor_user_id=$2 and action=$3 and resource_id=$4 and resource_version=$5
       and verified_at is not null and consumed_at is null and expires_at>now()
     returning id`,
    [id, actor.userId, kind, resourceId, version],
  );
  if (!result.rowCount)
    throw new ApiError(
      403,
      'CONFIRMATION_REQUIRED',
      'Valid email confirmation required for current terms',
    );
}

export default router;
