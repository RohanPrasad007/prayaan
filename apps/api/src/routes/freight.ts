import { config } from '../config.js';
import { Router } from 'express';
import type { SplitPlan } from '../split-delivery-store.js';
import { freightAcceptInputSchema } from './checkout-schema.js';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { orderAdvanceMinor, freightCostMinor } from '../domain.js';
import { finalizeBookingFreight } from '../booking-freight.js';
import { idempotent } from '../idempotency.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { addressCoordinate, roadRoute } from '../road-routing.js';
import {
  requirePlacedFreightOrder,
  requireQuotableFreightOrder,
} from '../freight-estimate-guard.js';
import {
  cargoPriceFingerprint,
  estimatedDurationSeconds,
  platformTariff,
  pricePlatformCargo,
} from '../platform-tariff.js';

const router = Router();
const uuid = z.uuid();

router.get(
  '/consignments/:consignmentId/road-route',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.consignmentId);
    response.setHeader('Cache-Control', 'private, no-store');
    // RLS restricts consignment reads to the buyer, seller, assigned carrier,
    // or a corridor-matched fleet with an open pool request.
    const found = await pool.query(
      'select origin,destination from app.consignments where id=$1',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    const origin = addressCoordinate(found.rows[0].origin);
    const destination = addressCoordinate(found.rows[0].destination);
    if (!origin || !destination) {
      response.json({
        data: { status: 'UNAVAILABLE', reason: 'COORDINATES_MISSING' },
      });
      return;
    }
    let route;
    try {
      route = await roadRoute(origin, destination);
    } catch {
      route = null;
    }
    const current = await pool.query(
      'select origin,destination from app.consignments where id=$1',
      [id],
    );
    if (
      !current.rows[0] ||
      JSON.stringify(current.rows[0]) !== JSON.stringify(found.rows[0])
    )
      throw new ApiError(
        409,
        'STALE_BOOKED_GATES',
        'Booked gates changed while calculating road data. Refresh the request before retrying.',
      );
    response.json({
      data: route
        ? {
            status: 'AVAILABLE',
            ...route,
            notice:
              'Current directed car-route reference; not truck-certified or the accepted freight snapshot. Data © Geoapify / Openrouteservice, © OpenStreetMap contributors.',
          }
        : { status: 'UNAVAILABLE', reason: 'PROVIDER_UNAVAILABLE' },
    });
  }),
);

router.post(
  '/freight-estimates/road-route',
  idempotent('CREATE_ROAD_FREIGHT_ESTIMATE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({
        consignmentId: uuid,
        rateCardId: uuid,
        tollsMinor: z.number().int().nonnegative().safe().default(0),
      }),
      request.body,
    );
    const found = await pool.query(
      `select c.origin,c.destination,o.id as order_id,o.buyer_business_id,o.status as order_status
     from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1`,
      [input.consignmentId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(actor, found.rows[0].buyer_business_id, 'BUYER');
    if (found.rows[0].order_status !== 'PLACED')
      throw new ApiError(
        409,
        'INVALID_ORDER_STATE',
        'Freight estimate requires an unpaid placed order',
      );
    const origin = addressCoordinate(found.rows[0].origin);
    const destination = addressCoordinate(found.rows[0].destination);
    if (!origin || !destination)
      throw new ApiError(
        409,
        'COORDINATES_MISSING',
        'Both addresses need coordinates for road routing',
      );
    const card = await pool.query('select * from app.rate_cards where id=$1', [
      input.rateCardId,
    ]);
    if (!card.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Rate card not found');
    let route;
    try {
      route = await roadRoute(origin, destination);
    } catch {
      route = null;
    }
    if (!route)
      throw new ApiError(
        503,
        'ROUTE_UNAVAILABLE',
        'Road route could not be estimated',
      );
    const amount = freightCostMinor(
      route.distanceM,
      BigInt(card.rows[0].rate_minor_per_km),
      Number(card.rows[0].body_multiplier_bp),
      BigInt(input.tollsMinor),
    );
    const estimate = await transaction(async (client) => {
      await requirePlacedFreightOrder(client, found.rows[0].order_id);
      const result = await client.query(
        `insert into app.freight_estimates
        (consignment_id,rate_card_id,distance_m,tolls_minor,amount_minor,source,
         route_provider,route_profile,route_observed_at,route_duration_seconds,route_truck_safe)
       values($1,$2,$3,$4,$5,'DEMO',$6,$7,$8,$9,false) returning *`,
        [
          input.consignmentId,
          input.rateCardId,
          route.distanceM,
          input.tollsMinor,
          amount.toString(),
          route.provider,
          route.profile,
          route.observedAt,
          route.durationSeconds,
        ],
      );
      return result.rows[0];
    });
    response.status(201).json({
      data: {
        ...estimate,
        notice:
          route.provider === 'GEOAPIFY'
            ? 'Geoapify drive distance with demo rate-card pricing. Not truck-certified or a carrier commitment. Data © Geoapify, © OpenStreetMap contributors.'
            : 'OpenRouteService driving-car distance with demo rate-card pricing. Not truck-certified or a carrier commitment.',
      },
    });
  }),
);

// Platform prices are computed from booked gates and seller-confirmed cargo,
// never from a client-supplied distance, amount or Fleet bid.
router.post(
  '/orders/:orderId/platform-freight',
  idempotent('CALCULATE_PLATFORM_FREIGHT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const order = await pool.query('select * from app.orders where id=$1', [
      orderId,
    ]);
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    if (!['PLACED', 'CONFIRMED'].includes(order.rows[0].status))
      throw new ApiError(409, 'ORDER_LOCKED', 'This order cannot be priced');
    const cargo = await pool.query(
      "select c.*,app.consignment_split_plan_view(c.id) as split_plan from app.consignments c where order_id=$1 and status<>'CANCELLED' order by id",
      [orderId],
    );
    if (!cargo.rowCount)
      throw new ApiError(409, 'NO_CONSIGNMENTS', 'No cargo to price');
    const plans: Array<{
      c: Record<string, any>;
      existing?: Record<string, any>;
      route?: NonNullable<Awaited<ReturnType<typeof roadRoute>>>;
      calculation?: ReturnType<typeof pricePlatformCargo>;
      segments?: NonNullable<Awaited<ReturnType<typeof roadRoute>>>[];
    }> = [];
    for (const c of cargo.rows) {
      const accepted = await pool.query(
        'select * from app.freight_estimates where consignment_id=$1 and accepted_at is not null and superseded_at is null',
        [c.id],
      );
      if (
        accepted.rows[0] &&
        (order.rows[0].advance_schedule !== 'UPFRONT_20_TOTAL' ||
          accepted.rows[0].pricing_snapshot?.cargoFingerprint ===
            cargoPriceFingerprint(c))
      ) {
        plans.push({ c, existing: accepted.rows[0] });
        continue;
      }
      if (
        (!['PENDING', 'READY'].includes(c.status) &&
          !(c.status === 'ASSIGNED' && c.routing_revision > 0)) ||
        !c.packing_version ||
        (!c.is_cargo_ready &&
          order.rows[0].advance_schedule !== 'UPFRONT_20_TOTAL')
      )
        throw new ApiError(
          409,
          'PACKING_REQUIRED',
          'Ask each seller to save packing and confirm final ready weight and volume before calculating freight',
        );
      const origin = addressCoordinate(c.origin),
        destination = addressCoordinate(c.destination);
      if (!origin || !destination)
        throw new ApiError(
          409,
          'ROUTE_PIN_REQUIRED',
          'Confirm both booked pickup and delivery gates',
        );
      let route;
      const split = c.split_plan as SplitPlan | null;
      const segments: NonNullable<Awaited<ReturnType<typeof roadRoute>>>[] = [];
      try {
        if (split) {
          let from = origin;
          for (const drop of split.drops) {
            const to = addressCoordinate(drop.address);
            if (!to)
              throw new ApiError(
                409,
                'ROUTE_PIN_REQUIRED',
                'Every split gate needs its approved coordinate',
              );
            const segment = await roadRoute(from, to);
            if (!segment)
              throw new ApiError(
                503,
                'ROUTE_UNAVAILABLE',
                'Every approved split road leg is required for freight',
              );
            segments.push(segment);
            from = to;
          }
          if (
            new Set(segments.map((l) => `${l.provider}:${l.profile}`)).size !==
            1
          )
            throw new ApiError(
              503,
              'SPLIT_ROUTE_PROVIDER_CHANGED',
              'Retry the complete route with one consistent road provider',
            );
          const {
            geometry: _firstLegGeometry,
            geometryError: _firstLegError,
            ...provenance
          } = segments[0]!;
          route = {
            ...provenance,
            distanceM: segments.reduce((n, l) => n + l.distanceM, 0),
            durationSeconds: segments.reduce(
              (n, l) => n + l.durationSeconds,
              0,
            ),
          };
        } else route = await roadRoute(origin, destination);
      } catch {
        route = null;
      }
      if (!route)
        throw new ApiError(
          503,
          'ROUTE_UNAVAILABLE',
          'Road distance and travel time are unavailable; no price was created',
        );
      const calculation = pricePlatformCargo(
        route.distanceM,
        Number(c.weight_kg),
        Number(c.volume_m3),
        route.durationSeconds,
      );
      if (split)
        calculation.estimatedSeconds = estimatedDurationSeconds(
          route.durationSeconds,
          split.drops.length + 1,
        );
      plans.push({ c, route, calculation, ...(split ? { segments } : {}) });
    }
    const rows = await transaction(async (client) => {
      const lockedOrder = await client.query(
        'select * from app.orders where id=$1 for update',
        [orderId],
      );
      await requireQuotableFreightOrder(client, orderId);
      const result = [];
      for (const plan of plans) {
        const current = await client.query(
          'select * from app.consignments where id=$1 for update',
          [plan.c.id],
        );
        const c = current.rows[0];
        if (
          !c ||
          c.version !== plan.c.version ||
          cargoPriceFingerprint(c) !== cargoPriceFingerprint(plan.c)
        )
          throw new ApiError(
            409,
            'CARGO_CHANGED',
            'Cargo or gates changed; calculate freight again',
          );
        const accepted = await client.query(
          'select * from app.freight_estimates where consignment_id=$1 and accepted_at is not null and superseded_at is null',
          [c.id],
        );
        if (
          accepted.rows[0] &&
          (order.rows[0].advance_schedule !== 'UPFRONT_20_TOTAL' ||
            accepted.rows[0].pricing_snapshot?.cargoFingerprint ===
              cargoPriceFingerprint(c))
        ) {
          result.push(accepted.rows[0]);
          continue;
        }
        if (!plan.calculation || !plan.route)
          throw new ApiError(
            409,
            'FREIGHT_CHANGED',
            'Freight changed; refresh',
          );
        await client.query(
          "update app.freight_estimates set superseded_at=now() where consignment_id=$1 and source='PLATFORM_TARIFF' and superseded_at is null",
          [c.id],
        );
        const snapshot = {
          ...plan.calculation,
          cargoFingerprint: cargoPriceFingerprint(c),
          tariff: platformTariff,
          ...(plan.segments
            ? {
                splitPlanId: plan.c.split_plan.id,
                splitPlanVersion: plan.c.split_plan.version,
                routeSegments: plan.segments.map(
                  ({ geometry: _geometry, ...segment }) => segment,
                ),
              }
            : {}),
        };
        const inserted = await client.query(
          `insert into app.freight_estimates
        (consignment_id,distance_m,amount_minor,source,quote_terms,expires_at,route_provider,route_profile,route_observed_at,route_duration_seconds,route_truck_safe,pricing_snapshot,carrier_business_id)
        values($1,$2,$3,'PLATFORM_TARIFF',$4,now()+interval '24 hours',$5,$6,$7,$8,false,$9,app.corrected_freight_carrier($1)) returning *`,
          [
            c.id,
            plan.route.distanceM,
            plan.calculation.amountMinor,
            `${config.APP_NAME} demo tariff: distance × larger weight/volume share. No Fleet bidding. Tolls and special services excluded.`,
            plan.route.provider,
            plan.route.profile,
            plan.route.observedAt,
            plan.route.durationSeconds,
            JSON.stringify(snapshot),
          ],
        );
        result.push(inserted.rows[0]);
      }
      if (
        lockedOrder.rows[0].advance_schedule === 'UPFRONT_20_TOTAL' &&
        lockedOrder.rows[0].status === 'PLACED'
      )
        await finalizeBookingFreight(client, orderId);
      return result;
    });
    response.status(201).json({ data: rows });
  }),
);

router.post(
  '/rate-cards/demo',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({
        ownerBusinessId: uuid,
        rateMinorPerKm: z.number().int().positive().safe(),
        bodyMultiplierBp: z.number().int().min(1000).max(100000).default(10000),
      }),
      request.body,
    );
    await requireBusiness(actor, input.ownerBusinessId, 'FLEET_OPERATOR', true);
    const result = await pool.query(
      "insert into app.rate_cards (owner_business_id,rate_minor_per_km,body_multiplier_bp,source) values ($1,$2,$3,'DEMO') returning *",
      [input.ownerBusinessId, input.rateMinorPerKm, input.bodyMultiplierBp],
    );
    response.status(201).json({ data: { ...result.rows[0], demo: true } });
  }),
);

router.post(
  '/freight-estimates/demo',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({
        consignmentId: uuid,
        rateCardId: uuid,
        distanceM: z.number().int().positive().safe(),
        tollsMinor: z.number().int().nonnegative().safe().default(0),
      }),
      request.body,
    );
    const consignment = await pool.query(
      'select c.*,o.buyer_business_id,o.status as order_status from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1',
      [input.consignmentId],
    );
    if (!consignment.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(
      actor,
      consignment.rows[0].buyer_business_id,
      'BUYER',
    );
    if (consignment.rows[0].order_status !== 'PLACED')
      throw new ApiError(
        409,
        'INVALID_ORDER_STATE',
        'Freight estimate requires an unpaid placed order',
      );
    const card = await pool.query('select * from app.rate_cards where id=$1', [
      input.rateCardId,
    ]);
    if (!card.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Rate card not found');
    const amount = freightCostMinor(
      input.distanceM,
      BigInt(card.rows[0].rate_minor_per_km),
      Number(card.rows[0].body_multiplier_bp),
      BigInt(input.tollsMinor),
    );
    const estimate = await transaction(async (client) => {
      await requirePlacedFreightOrder(client, consignment.rows[0].order_id);
      const result = await client.query(
        "insert into app.freight_estimates (consignment_id,rate_card_id,distance_m,tolls_minor,amount_minor,source) values ($1,$2,$3,$4,$5,'DEMO') returning *",
        [
          input.consignmentId,
          input.rateCardId,
          input.distanceM,
          input.tollsMinor,
          amount.toString(),
        ],
      );
      return result.rows[0];
    });
    response.status(201).json({
      data: {
        ...estimate,
        notice:
          'Illustrative demo freight; distance supplied for demo and no live routing verified',
      },
    });
  }),
);

router.get(
  '/orders/:orderId/freight-estimates',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const order = await pool.query(
      'select buyer_business_id from app.orders where id=$1',
      [orderId],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const quotes = await pool.query(
      `select f.* from app.freight_estimates f join app.consignments c on c.id=f.consignment_id
     where c.order_id=$1 order by c.id,f.created_at,f.id`,
      [orderId],
    );
    response.json({ data: quotes.rows });
  }),
);

router.post(
  '/orders/:orderId/freight-quote-invitations',
  idempotent('INVITE_FREIGHT_QUOTE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const input = parse(z.object({ fleetBusinessId: uuid }), request.body);
    const order = await pool.query(
      'select buyer_business_id,status from app.orders where id=$1',
      [orderId],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const fleet = await pool.query(
      `select b.id from app.businesses b join app.business_capabilities cap on cap.business_id=b.id
     where b.id=$1 and b.status='ACTIVE' and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'`,
      [input.fleetBusinessId],
    );
    if (!fleet.rows[0])
      throw new ApiError(
        404,
        'FLEET_NOT_FOUND',
        'Active fleet business not found',
      );
    const invitations = await transaction(async (client) => {
      await requireQuotableFreightOrder(client, orderId);
      const consignments = await client.query(
        "select id from app.consignments where order_id=$1 and status<>'CANCELLED'",
        [orderId],
      );
      if (!consignments.rowCount)
        throw new ApiError(
          409,
          'NO_CONSIGNMENTS',
          'No consignments require a quote',
        );
      const rows = [];
      for (const consignment of consignments.rows) {
        const invited = await client.query(
          `insert into app.freight_quote_invitations
         (consignment_id,buyer_business_id,fleet_business_id,created_by_auth_user_id)
         values ($1,$2,$3,$4)
         on conflict (consignment_id,fleet_business_id) do nothing returning *`,
          [
            consignment.id,
            order.rows[0].buyer_business_id,
            input.fleetBusinessId,
            actor.userId,
          ],
        );
        if (invited.rows[0]) rows.push(invited.rows[0]);
        else {
          const existing = await client.query(
            'select * from app.freight_quote_invitations where consignment_id=$1 and fleet_business_id=$2',
            [consignment.id, input.fleetBusinessId],
          );
          rows.push(existing.rows[0]);
        }
      }
      return rows;
    });
    response.status(201).json({ data: invitations });
  }),
);

router.get(
  '/orders/:orderId/freight-quote-invitations',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const order = await pool.query(
      'select buyer_business_id from app.orders where id=$1',
      [orderId],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const invitations = await pool.query(
      `select i.id,i.consignment_id,i.fleet_business_id,i.created_at
       from app.freight_quote_invitations i join app.consignments c on c.id=i.consignment_id
       where c.order_id=$1 order by i.created_at desc,i.id desc limit 100`,
      [orderId],
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: invitations.rows });
  }),
);

router.get(
  '/freight-quote-invitations',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const fleetBusinessId = parse(uuid, request.query.fleetBusinessId);
    await requireBusiness(actor, fleetBusinessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      `select i.*,c.public_ref as consignment_ref,c.origin,c.destination,c.weight_kg,
       c.package_count,o.public_ref as order_ref,o.status as order_status,
       (select row_to_json(f) from app.freight_estimates f
        where f.consignment_id=i.consignment_id and f.carrier_business_id=i.fleet_business_id
          and f.superseded_at is null order by f.created_at desc limit 1) as current_quote
     from app.freight_quote_invitations i
     join app.consignments c on c.id=i.consignment_id
     join app.orders o on o.id=c.order_id
     where i.fleet_business_id=$1 order by i.created_at desc limit 100`,
      [fleetBusinessId],
    );
    response.json({ data: result.rows });
  }),
);

router.post(
  '/freight-quote-invitations/:invitationId/quotes',
  asyncRoute(async (_request, _response) => {
    throw new ApiError(
      409,
      'PLATFORM_PRICING_REQUIRED',
      `${config.APP_NAME} calculates freight from distance and cargo share. Accept the displayed job price in Transport Requests instead of submitting a bid.`,
    );
  }),
);
router.get('/freight-tariff', (_request, response) =>
  response.json({ data: { ...platformTariff, demo: true, currency: 'INR' } }),
);

router.post(
  '/freight-estimates/:estimateId/revise/demo',
  idempotent('REVISE_FREIGHT_DEMO'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const estimateId = parse(uuid, request.params.estimateId);
    const input = parse(
      z.object({
        distanceM: z.number().int().positive().safe(),
        tollsMinor: z.number().int().nonnegative().safe().default(0),
        reason: z.string().trim().min(5).max(500),
      }),
      request.body,
    );
    const found = await pool.query(
      `select o.id as order_id,o.buyer_business_id from app.freight_estimates f
     join app.consignments c on c.id=f.consignment_id join app.orders o on o.id=c.order_id
     where f.id=$1`,
      [estimateId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Freight estimate not found');
    await requireBusiness(actor, found.rows[0].buyer_business_id, 'BUYER');
    const revised = await transaction(async (client) => {
      const order = await client.query(
        'select * from app.orders where id=$1 for update',
        [found.rows[0].order_id],
      );
      if (order.rows[0]?.status !== 'PLACED')
        throw new ApiError(
          409,
          'INVALID_ORDER_STATE',
          'Freight can change only before advance payment',
        );
      const paid = await client.query(
        'select 1 from app.order_payment_records where order_id=$1 limit 1',
        [found.rows[0].order_id],
      );
      if (paid.rowCount)
        throw new ApiError(
          409,
          'PAYMENT_EXISTS',
          'Freight cannot change after payment',
        );
      const priorResult = await client.query(
        'select * from app.freight_estimates where id=$1 for update',
        [estimateId],
      );
      const prior = priorResult.rows[0];
      if (
        !prior ||
        !prior.accepted_at ||
        prior.superseded_at ||
        prior.source !== 'DEMO'
      ) {
        throw new ApiError(
          409,
          'QUOTE_NOT_CURRENT',
          'Only an active accepted demo quote can be revised',
        );
      }
      const pickupStarted = await client.query<{ started: boolean }>(
        'select app.freight_pickup_started($1) as started',
        [found.rows[0].order_id],
      );
      if (pickupStarted.rows[0]?.started)
        throw new ApiError(
          409,
          'PICKUP_STARTED',
          'Freight cannot change after pickup handover begins',
        );
      const cardResult = await client.query(
        'select * from app.rate_cards where id=$1',
        [prior.rate_card_id],
      );
      const card = cardResult.rows[0];
      if (!card)
        throw new ApiError(
          409,
          'RATE_CARD_MISSING',
          'Rate card is unavailable',
        );
      const amount = freightCostMinor(
        input.distanceM,
        BigInt(card.rate_minor_per_km),
        Number(card.body_multiplier_bp),
        BigInt(input.tollsMinor),
      );
      await client.query(
        'update app.freight_estimates set superseded_at=now() where id=$1',
        [estimateId],
      );
      const result = await client.query(
        `insert into app.freight_estimates
         (consignment_id,rate_card_id,distance_m,tolls_minor,amount_minor,source,replaces_estimate_id,revision_reason,revised_by_auth_user_id)
       values ($1,$2,$3,$4,$5,'DEMO',$6,$7,$8) returning *`,
        [
          prior.consignment_id,
          prior.rate_card_id,
          input.distanceM,
          input.tollsMinor,
          amount.toString(),
          estimateId,
          input.reason,
          actor.userId,
        ],
      );
      const freight =
        BigInt(order.rows[0].freight_total_minor) -
        BigInt(prior.amount_minor) +
        amount;
      const total =
        BigInt(order.rows[0].goods_subtotal_minor) +
        freight +
        BigInt(order.rows[0].charges_minor);
      await client.query(
        `update app.orders set freight_total_minor=$2,total_minor=$3,advance_due_minor=$4,version=version+1
       where id=$1`,
        [
          found.rows[0].order_id,
          freight.toString(),
          total.toString(),
          orderAdvanceMinor(
            BigInt(order.rows[0].goods_subtotal_minor),
            freight,
            BigInt(order.rows[0].charges_minor),
            order.rows[0].advance_schedule,
          ).toString(),
        ],
      );
      return result.rows[0];
    });
    response
      .status(201)
      .json({ data: { ...revised, buyerReapprovalRequired: true } });
  }),
);

router.post(
  '/orders/:orderId/accept-freight',
  idempotent('ACCEPT_FREIGHT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const input = parse(freightAcceptInputSchema, request.body);
    const order = await pool.query(
      'select buyer_business_id from app.orders where id=$1',
      [orderId],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const updated = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.orders where id=$1 for update',
        [orderId],
      );
      if (!['PLACED', 'CONFIRMED'].includes(locked.rows[0].status))
        throw new ApiError(
          409,
          'INVALID_ORDER_STATE',
          'Order cannot accept freight',
        );
      if (
        input.expectedOrderVersion !== undefined &&
        input.expectedOrderVersion !== Number(locked.rows[0].version)
      )
        throw new ApiError(
          409,
          'ORDER_VERSION_CHANGED',
          'Order changed. Review current prices before accepting freight.',
        );
      const pickupStarted = await client.query<{ started: boolean }>(
        'select app.freight_pickup_started($1) as started',
        [orderId],
      );
      if (pickupStarted.rows[0]?.started)
        throw new ApiError(
          409,
          'PICKUP_STARTED',
          'Freight cannot change after pickup handover begins',
        );
      const consignments = await client.query(
        "select id from app.consignments where order_id=$1 and status <> 'CANCELLED'",
        [orderId],
      );
      const estimates = await client.query(
        'select * from app.freight_estimates where id=any($1::uuid[]) for update',
        [input.estimateIds],
      );
      const expected = new Set(
        consignments.rows.map((row) => row.id as string),
      );
      const actual = new Set(
        estimates.rows.map((row) => row.consignment_id as string),
      );
      if (
        expected.size !== input.estimateIds.length ||
        estimates.rowCount !== expected.size ||
        actual.size !== expected.size ||
        [...actual].some((id) => !expected.has(id))
      ) {
        throw new ApiError(
          400,
          'INCOMPLETE_FREIGHT',
          'Provide exactly one estimate for each consignment',
        );
      }
      if (estimates.rows.some((row) => row.superseded_at)) {
        throw new ApiError(
          409,
          'QUOTE_SUPERSEDED',
          'A selected quote has been superseded',
        );
      }
      if (
        estimates.rows.some(
          (row) =>
            !['CARRIER_QUOTE', 'PLATFORM_TARIFF'].includes(row.source) ||
            (row.source === 'CARRIER_QUOTE' && !row.carrier_business_id) ||
            !row.expires_at ||
            (!row.accepted_at &&
              new Date(row.expires_at).getTime() <= Date.now()),
        )
      ) {
        throw new ApiError(
          409,
          'CARRIER_QUOTE_REQUIRED',
          'A current platform price is required for every consignment',
        );
      }
      for (const estimate of estimates.rows.filter(
        (row) => row.source === 'PLATFORM_TARIFF' && !row.accepted_at,
      )) {
        const cargo = await client.query(
          'select * from app.consignments where id=$1 for share',
          [estimate.consignment_id],
        );
        if (
          (!cargo.rows[0]?.is_cargo_ready &&
            !(
              locked.rows[0].advance_schedule === 'UPFRONT_20_TOTAL' &&
              cargo.rows[0]?.packing_version
            )) ||
          cargoPriceFingerprint(cargo.rows[0]) !==
            estimate.pricing_snapshot?.cargoFingerprint
        )
          throw new ApiError(
            409,
            'CARGO_CHANGED',
            'Packing or booked gates changed; calculate freight again before accepting',
          );
      }
      const prior = await client.query(
        'select id,consignment_id from app.freight_estimates where consignment_id=any($1::uuid[]) and accepted_at is not null and superseded_at is null',
        [[...expected]],
      );
      if (prior.rows.some((row) => !input.estimateIds.includes(row.id))) {
        throw new ApiError(
          409,
          'FREIGHT_ALREADY_ACCEPTED',
          'Select the current quote for every consignment',
        );
      }
      if (estimates.rows.every((row) => row.accepted_at)) {
        throw new ApiError(
          409,
          'FREIGHT_ALREADY_ACCEPTED',
          'The selected quotes are already accepted',
        );
      }
      const freight = estimates.rows.reduce(
        (sum, row) => sum + BigInt(row.amount_minor),
        0n,
      );
      const total =
        BigInt(locked.rows[0].goods_subtotal_minor) +
        freight +
        BigInt(locked.rows[0].charges_minor);
      if (
        input.expectedTotalMinor !== undefined &&
        input.expectedTotalMinor !== total.toString()
      )
        throw new ApiError(
          409,
          'ORDER_TOTAL_CHANGED',
          'Order total changed. Review it before accepting freight.',
        );
      await client.query(
        'update app.freight_estimates set accepted_at=now() where id=any($1::uuid[]) and accepted_at is null',
        [input.estimateIds],
      );
      const result = await client.query(
        'update app.orders set freight_total_minor=$2,total_minor=$3,advance_due_minor=$4,version=version+1 where id=$1 returning *',
        [
          orderId,
          freight.toString(),
          total.toString(),
          locked.rows[0].status === 'PLACED'
            ? orderAdvanceMinor(
                BigInt(locked.rows[0].goods_subtotal_minor),
                freight,
                BigInt(locked.rows[0].charges_minor),
                locked.rows[0].advance_schedule,
              ).toString()
            : String(locked.rows[0].advance_due_minor),
        ],
      );
      return result.rows[0];
    });
    response.json({ data: updated });
  }),
);

export default router;
