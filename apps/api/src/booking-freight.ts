import { config } from './config.js';
import type { PoolClient } from 'pg';
import { transaction } from './db.js';
import { ApiError } from './errors.js';
import { bookingLocationSnapshot } from './operational-location-snapshot.js';
import {
  prepareListingFreight,
  type CheckoutLotLine,
} from './checkout-freight.js';
import { cargoPriceFingerprint, platformTariff } from './platform-tariff.js';
import { advanceMinor } from './domain.js';

export type BookingFreight = Awaited<ReturnType<typeof prepareBookingFreight>>;

/** Short, authorized read followed by provider work with no database locks held.
 * Booking rechecks these physical bindings under its existing order/lot locks. */
export async function prepareBookingFreight(
  buyerBusinessId: string,
  items: readonly { lotId: string; quantity: number }[],
  destinationInput: unknown,
  awardedRfqBidId?: string,
) {
  if (
    !items.length ||
    items.length > 100 ||
    new Set(items.map((i) => i.lotId)).size !== items.length
  )
    throw new ApiError(
      400,
      'INVALID_CHECKOUT_ITEMS',
      'Use one to one hundred distinct listing items',
    );
  const current = await transaction(async (client) => {
    const lots = await client.query(
      `select l.*,app.lot_packing_view(l.id) as packing_profiles
       from app.product_lots l join app.businesses b on b.id=l.seller_business_id
       where l.id=any($1::uuid[]) and l.status='PUBLISHED' and b.status='ACTIVE' order by l.id`,
      [items.map((i) => i.lotId)],
    );
    if (lots.rowCount !== items.length)
      throw new ApiError(
        404,
        'LOT_NOT_FOUND',
        'One or more published listings are unavailable',
      );
    // Resolve only the authenticated Buyer's accepted award. No client-supplied
    // origin override can enter pricing through this internal bid identifier.
    const awarded = awardedRfqBidId
      ? await client.query(
          `select b.seller_business_id,b.origin_location
           from app.rfq_bids b join app.rfqs r on r.id=b.rfq_id
           where b.id=$1 and b.status='ACCEPTED' and r.status='AWARDED'
             and r.awarded_bid_id=b.id and r.buyer_business_id=$2`,
          [awardedRfqBidId, buyerBusinessId],
        )
      : null;
    const pickup = awarded?.rows[0];
    if (awardedRfqBidId && !pickup)
      throw new ApiError(409, 'BID_NOT_ACCEPTED', 'Accepted bid not found');
    if (pickup?.origin_location) {
      const current = await client.query(
        'select app.rfq_bid_pickup_is_current($1) as current',
        [awardedRfqBidId],
      );
      if (!current.rows[0]?.current)
        throw new ApiError(
          409,
          'STALE_LOCATION_VERSION',
          'The awarded pickup gate changed. Review the quotation and confirm the current gate before creating an order.',
        );
    }
    const lines: CheckoutLotLine[] = items.map((item) => {
      const lot = lots.rows.find((l) => l.id === item.lotId)!;
      if (lot.seller_business_id === buyerBusinessId)
        throw new ApiError(
          400,
          'SELF_TRADE',
          'A business cannot buy its own listing',
        );
      if (
        item.quantity < Number(lot.minimum_order_qty) ||
        (lot.supply_mode !== 'ON_DEMAND' &&
          item.quantity > Number(lot.available_qty))
      )
        throw new ApiError(
          409,
          'LOT_UNAVAILABLE',
          'Listing quantity is unavailable',
        );
      if (pickup && lot.seller_business_id !== pickup.seller_business_id)
        throw new ApiError(
          409,
          'BID_LOT_MISMATCH',
          'The awarded Seller must own every listing',
        );
      return {
        lot: pickup?.origin_location
          ? { ...lot, origin_location: pickup.origin_location }
          : lot,
        quantity: String(item.quantity),
      };
    });
    const destination = await bookingLocationSnapshot(
      client,
      buyerBusinessId,
      'DELIVERY_GATE',
      destinationInput,
    );
    return { lines, destination };
  });
  const plans = await prepareListingFreight(current.lines, current.destination);
  return { plans, preparedAt: Date.now() };
}

const gateKeys = [
  'city',
  'locationName',
  'address',
  'state',
  'pincode',
  'latitude',
  'longitude',
  'sourceLocationId',
  'sourceLocationVersion',
] as const;
function gateBinding(value: unknown) {
  const gate = value as Record<string, unknown>;
  return JSON.stringify(gateKeys.map((key) => gate[key] ?? null));
}

/** Attach only to the exact newly initialized cargo, never a stale road result.
 * initialize_lot_packing holds the lot/profile locks until this transaction ends. */
export async function attachBookingFreight(
  client: PoolClient,
  consignmentId: string,
  prepared: BookingFreight,
) {
  const result = await client.query(
    'select * from app.consignments where id=$1 for update',
    [consignmentId],
  );
  const cargo = result.rows[0];
  const plan = prepared.plans.find(
    (p) => p.sellerBusinessId === cargo?.seller_business_id,
  );
  const packed = await client.query(
    'select lines from app.consignment_packing_versions where consignment_id=$1 and version=1',
    [consignmentId],
  );
  const lines = packed.rows[0]?.lines as
    Array<Record<string, unknown>> | undefined;
  const expected = plan?.declarations;
  if (
    !cargo ||
    !plan ||
    !lines ||
    !expected ||
    Date.now() - prepared.preparedAt > 300_000 ||
    cargo.packing_version !== 1 ||
    cargo.is_cargo_ready ||
    cargo.status !== 'PENDING' ||
    gateBinding(cargo.origin) !== gateBinding(plan.booking.origin) ||
    gateBinding(cargo.destination) !== gateBinding(plan.booking.destination) ||
    Number(cargo.weight_kg) !== Number(plan.plan.grossWeightKgUpperBound) ||
    Number(cargo.volume_m3) !== Number(plan.plan.volumeM3) ||
    lines.length !== expected.length ||
    expected.some(
      (d) =>
        !lines.some(
          (line) =>
            line.lotId === d.lotId &&
            line.profileId === d.profileId &&
            line.profileVersion === d.profileVersion &&
            Number(line.quantity) === Number(d.quantity),
        ),
    )
  )
    throw new ApiError(
      409,
      'CHECKOUT_FREIGHT_CHANGED',
      'Listing packing or gates changed; refresh checkout and retry',
    );
  const snapshot = {
    ...plan.calculation,
    cargoFingerprint: cargoPriceFingerprint(cargo),
    tariff: platformTariff,
    measurementSource: 'SELLER_DECLARED_PLANNING',
    finalPackedMeasurementRequired: true,
    packingVersion: 1,
    advanceSchedule: 'UPFRONT_20_TOTAL',
  };
  const inserted = await client.query(
    `insert into app.freight_estimates
     (consignment_id,distance_m,amount_minor,source,quote_terms,expires_at,route_provider,route_profile,route_observed_at,route_duration_seconds,route_truck_safe,pricing_snapshot)
     values($1,$2,$3,'PLATFORM_TARIFF',$4,now()+interval '24 hours',$5,$6,$7,$8,false,$9) returning *`,
    [
      cargo.id,
      plan.route.distanceM,
      plan.calculation.amountMinor,
      `${config.APP_NAME} planning tariff from listing packing and booked road gates; demo pricing, not truck-certified. Tolls and special services excluded. Final packed measurement required.`,
      plan.route.provider,
      plan.route.profile,
      plan.route.observedAt,
      plan.route.durationSeconds,
      JSON.stringify(snapshot),
    ],
  );
  return inserted.rows[0];
}

export async function finalizeBookingFreight(
  client: PoolClient,
  orderId: string,
) {
  const result = await client.query(
    `select o.*,coalesce((select sum(f.amount_minor) from app.freight_estimates f
      join app.consignments c on c.id=f.consignment_id where c.order_id=o.id and c.status<>'CANCELLED'
      and f.source='PLATFORM_TARIFF' and f.superseded_at is null),0)::text as planned_freight
     from app.orders o where o.id=$1`,
    [orderId],
  );
  const order = result.rows[0];
  if (!order || order.status !== 'PLACED')
    throw new ApiError(
      409,
      'ORDER_LOCKED',
      'Only an unpaid placed order may initialize checkout totals',
    );
  const freight = BigInt(order.planned_freight),
    total =
      BigInt(order.goods_subtotal_minor) +
      freight +
      BigInt(order.charges_minor);
  if (total > 9223372036854775807n)
    throw new ApiError(
      400,
      'INVALID_AMOUNT',
      'The checkout total exceeds the supported amount',
    );
  const updated = await client.query(
    `update app.orders set advance_schedule='UPFRONT_20_TOTAL',freight_total_minor=$2,total_minor=$3,advance_due_minor=$4,
       version=version+case when advance_schedule='UPFRONT_20_TOTAL' then 1 else 0 end where id=$1 and status='PLACED' returning *`,
    [
      orderId,
      freight.toString(),
      total.toString(),
      advanceMinor(total).toString(),
    ],
  );
  return updated.rows[0];
}
