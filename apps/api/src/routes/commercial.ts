import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
} from '../http.js';
import { idempotent } from '../idempotency.js';
import { orderAdvanceMinor } from '../domain.js';
import {
  acceptUpfrontFreight,
  orderDemoPaymentSchema,
} from '../upfront-order.js';
import { readOrderFreight, freightComponent } from '../order-freight-view.js';
import { createTransportRequest } from '../transport-request.js';
import { contextualLogger } from '../logging.js';
import { markFleetNotificationReadSchema } from './fleet-notification-schema.js';
import { notificationPage } from '../notification-page.js';

const router = Router();
const uuid = z.uuid();

router.post(
  '/subscriptions/demo',
  idempotent('CREATE_SUBSCRIPTION_DEMO'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({
        businessId: uuid,
        method: z.enum(['UPI_SIMULATED', 'NEFT_SIMULATED', 'RTGS_SIMULATED']),
      }),
      request.body,
    );
    await requireBusiness(actor, input.businessId, undefined, true);
    const result = await transaction(async (client) => {
      await client.query(
        'select id from app.businesses where id=$1 for update',
        [input.businessId],
      );
      const active = await client.query(
        "select 1 from app.subscriptions where business_id=$1 and status='ACTIVE_DEMO' and ends_at>now()",
        [input.businessId],
      );
      if (active.rowCount)
        throw new ApiError(
          409,
          'SUBSCRIPTION_ACTIVE',
          'Demo subscription is already active',
        );
      const subscription = await client.query(
        `insert into app.subscriptions (business_id,plan_id,status,starts_at,ends_at)
       values ($1,'BUSINESS_MONTHLY_DEMO','ACTIVE_DEMO',now(),now()+interval '30 days') returning *`,
        [input.businessId],
      );
      const payment = await client.query(
        "insert into app.subscription_transactions (subscription_id,method,amount_minor,status) values ($1,$2,89900,'SUCCEEDED_DEMO') returning *",
        [subscription.rows[0].id, input.method],
      );
      return { subscription: subscription.rows[0], payment: payment.rows[0] };
    });
    response
      .status(201)
      .json({ data: { ...result, notice: 'DEMO — NO REAL MONEY MOVED' } });
  }),
);

router.get(
  '/subscriptions',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, undefined, true);
    const [subscription, drivers] = await Promise.all([
      pool.query(
        `select * from app.subscriptions where business_id=$1 order by starts_at desc limit 1`,
        [businessId],
      ),
      pool.query(
        `select count(*) filter (where status='ACTIVE')::int as active_count
      from app.drivers where owner_business_id=$1 and archived_at is null`,
        [businessId],
      ),
    ]);
    const current = subscription.rows[0] ?? null;
    response.json({
      data: {
        ...(current
          ? {
              id: current.id,
              businessId: current.business_id,
              planId: current.plan_id,
              status: current.status,
              startsAt: current.starts_at,
              endsAt: current.ends_at,
              demo: current.demo,
              hasActiveSubscription:
                current.status === 'ACTIVE_DEMO' &&
                new Date(current.ends_at) > new Date(),
            }
          : { businessId, status: null, hasActiveSubscription: false }),
        activeDriversCount: drivers.rows[0].active_count,
        maxDriversCount: null,
      },
    });
  }),
);

router.get(
  '/subscriptions/transactions',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, undefined, true);
    const result = await pool.query(
      `select t.* from app.subscription_transactions t join app.subscriptions s on s.id=t.subscription_id
     where s.business_id=$1 order by t.created_at desc limit 100`,
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/subscriptions/current',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId);
    const [subscription, quota] = await Promise.all([
      pool.query(
        `select * from app.subscriptions where business_id=$1 and status='ACTIVE_DEMO'
      and ends_at>now() order by ends_at desc limit 1`,
        [businessId],
      ),
      pool.query(
        `select (now() at time zone 'Asia/Kolkata')::date::text as ist_day,
      coalesce((select change_count from app.price_change_counters where seller_business_id=$1
      and ist_day=(now() at time zone 'Asia/Kolkata')::date),0)::int as used`,
        [businessId],
      ),
    ]);
    const current = subscription.rows[0];
    const used = quota.rows[0].used as number;
    response.json({
      data: {
        hasActiveSubscription: Boolean(current),
        planId: current?.plan_id ?? null,
        startsAt: current?.starts_at ?? null,
        endsAt: current?.ends_at ?? null,
        status: current?.status ?? null,
        priceChangeQuota: {
          istDay: quota.rows[0].ist_day,
          used,
          remaining: Math.max(0, 2 - used),
          limit: 2,
        },
      },
    });
  }),
);

router.get(
  '/orders/:orderId/payment-readiness',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const order = await pool.query('select * from app.orders where id=$1', [
      orderId,
    ]);
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const consignments = await readOrderFreight(pool, order.rows[0]);
    const upfront = order.rows[0].advance_schedule === 'UPFRONT_20_TOTAL';
    const freightByConsignment = consignments.rows.map(freightComponent);
    const missingFreightConsignmentIds = consignments.rows
      .filter(
        (row) =>
          !row.accepted_estimate_id && (!upfront || !row.estimated_estimate_id),
      )
      .map((row) => row.id as string);
    const acceptedFreight = await pool.query(
      `select coalesce(sum(f.amount_minor),0)::text as amount from app.freight_estimates f
       join app.consignments c on c.id=f.consignment_id
       where c.order_id=$1 and c.status<>'CANCELLED' and f.accepted_at is not null
         and f.superseded_at is null and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')`,
      [orderId],
    );
    const freight = upfront
      ? consignments.rows.reduce(
          (sum, row) =>
            sum +
            BigInt(
              row.accepted_amount_minor ?? row.estimated_amount_minor ?? 0,
            ),
          0n,
        )
      : BigInt(acceptedFreight.rows[0].amount);
    const total =
      BigInt(order.rows[0].goods_subtotal_minor) +
      freight +
      BigInt(order.rows[0].charges_minor);
    const advanceDue =
      order.rows[0].status === 'PLACED'
        ? orderAdvanceMinor(
            BigInt(order.rows[0].goods_subtotal_minor),
            freight,
            BigInt(order.rows[0].charges_minor),
            order.rows[0].advance_schedule,
          )
        : BigInt(order.rows[0].advance_due_minor);
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: {
        orderId,
        status: order.rows[0].status,
        orderVersion: order.rows[0].version,
        advanceSchedule:
          order.rows[0].advance_schedule ?? 'LEGACY_GOODS_20_FREIGHT_FULL',
        goodsSubtotalMinor: String(order.rows[0].goods_subtotal_minor),
        freightTotalMinor: freight.toString(),
        totalMinor: total.toString(),
        requiresCheckoutConsent: upfront,
        missingFreightConsignmentIds,
        freightByConsignment,
        canPayAdvance:
          order.rows[0].status === 'PLACED' &&
          (!upfront ||
            (consignments.rows.length > 0 &&
              missingFreightConsignmentIds.length === 0)),
        advanceDueMinor: advanceDue.toString(),
      },
    });
  }),
);

router.post(
  '/orders/:orderId/payments/demo',
  idempotent('CREATE_ORDER_PAYMENT_DEMO'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const input = parse(orderDemoPaymentSchema, request.body);
    const order = await pool.query('select * from app.orders where id=$1', [
      orderId,
    ]);
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const outcome = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.orders where id=$1 for update',
        [orderId],
      );
      if (!locked.rows[0] || locked.rows[0].status === 'CANCELLED')
        throw new ApiError(409, 'INVALID_ORDER_STATE', 'Order cannot be paid');
      const prior = await client.query(
        "select purpose,amount_minor from app.order_payment_records where order_id=$1 and status='SUCCEEDED_DEMO'",
        [orderId],
      );
      if (prior.rows.some((row) => row.purpose === input.purpose))
        throw new ApiError(
          409,
          'ALREADY_PAID',
          'This demo payment already succeeded',
        );
      if (input.purpose === 'ADVANCE' && locked.rows[0].status !== 'PLACED')
        throw new ApiError(
          409,
          'INVALID_ORDER_STATE',
          'Only a placed order can pay the advance',
        );
      if (
        input.purpose === 'BALANCE' &&
        !prior.rows.some((row) => row.purpose === 'ADVANCE')
      )
        throw new ApiError(
          409,
          'ADVANCE_REQUIRED',
          'Demo advance must precede balance',
        );
      if (
        input.purpose === 'BALANCE' &&
        locked.rows[0].status !== 'DELIVERED'
      ) {
        throw new ApiError(
          409,
          'DELIVERY_REQUIRED',
          'Demo balance is due after confirmed delivery',
        );
      }
      if (
        input.purpose === 'ADVANCE' &&
        locked.rows[0].advance_schedule === 'UPFRONT_20_TOTAL'
      ) {
        const bank = await client.query(
          "select b.id from app.direct_bank_instructions b join app.consignments c on c.id=b.consignment_id where c.order_id=$1 and b.status not in ('VOIDED','REVERSED') limit 1",
          [orderId],
        );
        if (bank.rowCount)
          throw new ApiError(
            409,
            'BANK_PAYMENT_IN_PROGRESS',
            'Use the existing direct-bank workflow; simulated payment cannot confirm a bank transfer',
          );
        await acceptUpfrontFreight(client, locked.rows[0], input);
      }
      const consignments = await client.query(
        `select c.id from app.consignments c
       where c.order_id=$1 and c.status<>'CANCELLED' order by c.id`,
        [orderId],
      );
      const freightResult = await client.query(
        `select coalesce(sum(f.amount_minor),0)::text as freight from app.freight_estimates f
       join app.consignments c on c.id=f.consignment_id
       where c.order_id=$1 and c.status<>'CANCELLED' and f.accepted_at is not null and f.superseded_at is null
         and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')`,
        [orderId],
      );
      const freight = BigInt(freightResult.rows[0].freight);
      const total =
        BigInt(locked.rows[0].goods_subtotal_minor) +
        freight +
        BigInt(locked.rows[0].charges_minor);
      const advance = orderAdvanceMinor(
        BigInt(locked.rows[0].goods_subtotal_minor),
        freight,
        BigInt(locked.rows[0].charges_minor),
        locked.rows[0].advance_schedule,
      );
      const paidAdvance = prior.rows.find((row) => row.purpose === 'ADVANCE');
      const amount =
        input.purpose === 'ADVANCE'
          ? advance
          : BigInt(locked.rows[0].total_minor) -
            BigInt(paidAdvance.amount_minor);
      if (amount < 0n)
        throw new ApiError(
          409,
          'INVALID_ORDER_TOTAL',
          'Recorded advance exceeds the order total',
        );
      const result = await client.query(
        "insert into app.order_payment_records (order_id,purpose,method,amount_minor,status,transaction_reference) values ($1,$2,$3,$4,'SUCCEEDED_DEMO',$5) returning *",
        [
          orderId,
          input.purpose,
          input.method,
          amount.toString(),
          `DEMO-PAY-${crypto.randomUUID()}`,
        ],
      );
      const transportRequests = [];
      if (input.purpose === 'ADVANCE') {
        await client.query(
          "update app.orders set status='CONFIRMED',freight_total_minor=$2,total_minor=$3,advance_due_minor=$4,version=version+1 where id=$1 and status='PLACED'",
          [orderId, freight.toString(), total.toString(), advance.toString()],
        );
        await client.query(
          "insert into app.outbox_events (kind,aggregate_id,payload) values ('ORDER_ADVANCE_PAID',$1,$2)",
          [
            orderId,
            JSON.stringify({ businessId: locked.rows[0].buyer_business_id }),
          ],
        );
        for (const consignment of consignments.rows) {
          const created = await createTransportRequest(
            client,
            consignment.id,
            input.fleetBusinessId ?? null,
            orderId,
          );
          transportRequests.push(created.request);
        }
      }
      return { payment: result.rows[0], transportRequests };
    });
    response.status(201).json({
      data: {
        ...outcome.payment,
        transportRequests: outcome.transportRequests,
        dispatchStatus:
          input.purpose === 'ADVANCE' &&
          outcome.transportRequests.some(
            (request) => !request.owner_business_id,
          )
            ? 'OPEN_POOL'
            : 'READY',
        notice: 'DEMO — NO REAL MONEY MOVED',
      },
    });
  }),
);

router.get(
  '/fleet-businesses/:businessId/notifications',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.params.businessId);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    response.json(
      await notificationPage(pool, actor.userId, businessId, request.query),
    );
  }),
);

router.post(
  '/fleet-businesses/:businessId/notifications/read-all',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.params.businessId);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      `update app.fleet_notification_inbox f set read_at=now()
       from app.notifications n
       where n.id=f.notification_id and n.auth_user_id=$1
         and f.fleet_business_id=$2 and f.read_at is null
       returning f.notification_id`,
      [actor.userId, businessId],
    );
    response.json({ data: { updatedCount: result.rowCount } });
  }),
);

router.patch(
  '/fleet-businesses/:businessId/notifications/:notificationId/read',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.params.businessId);
    const notificationId = parse(uuid, request.params.notificationId);
    parse(markFleetNotificationReadSchema, request.body);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      `with changed as (
         update app.fleet_notification_inbox f set read_at=coalesce(f.read_at,now())
         from app.notifications n
         where n.id=f.notification_id and n.auth_user_id=$1
           and f.fleet_business_id=$2 and f.notification_id=$3
         returning f.notification_id,f.read_at
       )
       select n.id,n.auth_user_id,n.kind,n.payload,c.read_at,n.created_at
       from changed c join app.notifications n on n.id=c.notification_id`,
      [actor.userId, businessId, notificationId],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
    response.json({ data: result.rows[0] });
  }),
);

router.get(
  '/notifications',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    response.json(
      await notificationPage(pool, actor.userId, null, request.query),
    );
  }),
);

// Bounded SSE works on serverless hosts: clients reconnect with the last id.
// The worker remains the source of truth; this stream only observes inbox rows.
router.get(
  '/notifications/stream',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const incoming = request.query.cursor ?? request.headers['last-event-id'];
    let cursorTime = new Date().toISOString();
    let cursorId = '00000000-0000-0000-0000-000000000000';
    if (typeof incoming === 'string' && incoming.length <= 256) {
      try {
        const decoded = JSON.parse(
          Buffer.from(incoming, 'base64url').toString('utf8'),
        ) as unknown;
        if (
          !Array.isArray(decoded) ||
          decoded.length !== 2 ||
          !z.iso.datetime({ offset: true }).safeParse(decoded[0]).success ||
          !uuid.safeParse(decoded[1]).success
        )
          throw new Error('invalid cursor');
        cursorTime = decoded[0];
        cursorId = decoded[1];
      } catch {
        throw new ApiError(
          400,
          'INVALID_CURSOR',
          'Invalid notification cursor',
        );
      }
    } else if (incoming !== undefined) {
      throw new ApiError(400, 'INVALID_CURSOR', 'Invalid notification cursor');
    }
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();
    response.write('event: ready\ndata: {}\n\n');
    let closed = false;
    response.on('close', () => {
      closed = true;
    });
    const deadline = Date.now() + 20_000;
    try {
      while (!closed && Date.now() < deadline) {
        const updates = await pool.query(
          `select id,kind,payload,read_at,created_at,
           to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as cursor_created_at
         from app.notifications
         where auth_user_id=$1 and (created_at,id)>($2::timestamptz,$3::uuid)
         order by created_at,id limit 50`,
          [actor.userId, cursorTime, cursorId],
        );
        for (const row of updates.rows) {
          cursorTime = row.cursor_created_at;
          cursorId = row.id;
          const cursor = Buffer.from(
            JSON.stringify([cursorTime, cursorId]),
          ).toString('base64url');
          const { cursor_created_at: _cursorCreatedAt, ...notification } = row;
          response.write(
            `id: ${cursor}\nevent: notification\ndata: ${JSON.stringify(notification)}\n\n`,
          );
        }
        if (closed) break;
        response.write(': heartbeat\n\n');
        await new Promise((resolve) => setTimeout(resolve, 3_000));
      }
    } catch (error) {
      if (!closed)
        response.write(
          `event: error\ndata: ${JSON.stringify({ code: 'STREAM_UNAVAILABLE' })}\n\n`,
        );
      contextualLogger().error(
        { errorType: error instanceof Error ? error.name : 'UnknownError' },
        'Notification stream failed',
      );
    } finally {
      response.end();
    }
  }),
);

router.post(
  '/notifications/read-all',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const result = await pool.query(
      'update app.notifications set read_at=now() where auth_user_id=$1 and read_at is null returning id',
      [actor.userId],
    );
    response.json({ data: { updatedCount: result.rowCount } });
  }),
);

const markNotificationRead = (
  request: Request,
  response: Response,
  next: NextFunction,
): void => {
  asyncRoute(async () => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.notificationId);
    const result = await pool.query(
      'update app.notifications set read_at=coalesce(read_at,now()) where id=$1 and auth_user_id=$2 returning *',
      [id, actor.userId],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
    response.json({ data: result.rows[0] });
  })(request, response, next);
};
router.post('/notifications/:notificationId/read', markNotificationRead);
router.patch('/notifications/:notificationId/read', markNotificationRead);

export default router;
