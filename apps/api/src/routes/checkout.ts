import { Router } from 'express';
import { transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { advanceMinor, lineTotalMinor } from '../domain.js';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import {
  prepareListingFreight,
  type CheckoutLotLine,
} from '../checkout-freight.js';
import {
  checkoutFreightPreviewSchema,
  checkoutFreightPreviewResultSchema,
} from './checkout-schema.js';
const router = Router();
router.post(
  '/checkout/freight-preview',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      input = parse(checkoutFreightPreviewSchema, request.body);
    await requireBusiness(actor, input.buyerBusinessId, 'BUYER');
    // Resolve a short consistent read before calling the provider: no order, stock,
    // profile or gate locks are held while waiting for road service.
    const current = await transaction(async (client) => {
      const lots = await client.query(
        `select l.*,app.lot_packing_view(l.id) as packing_profiles
   from app.product_lots l join app.businesses b on b.id=l.seller_business_id
   where l.id=any($1::uuid[]) and l.status='PUBLISHED' and b.status='ACTIVE' order by l.id`,
        [input.items.map((i) => i.lotId)],
      );
      if (lots.rowCount !== input.items.length)
        throw new ApiError(
          404,
          'LOT_NOT_FOUND',
          'One or more published listings are unavailable',
        );
      const byId = new Map(lots.rows.map((l) => [l.id, l]));
      let goods = 0n;
      const lines: CheckoutLotLine[] = input.items.map((item) => {
        const lot = byId.get(item.lotId)!;
        if (lot.seller_business_id === input.buyerBusinessId)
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
        goods += lineTotalMinor(BigInt(lot.asking_price_minor), item.quantity);
        return { lot, quantity: String(item.quantity) };
      });
      if (goods > 9223372036854775807n)
        throw new ApiError(
          400,
          'INVALID_AMOUNT',
          'The goods total exceeds the supported amount',
        );
      const destination = await bookingLocationSnapshot(
        client,
        input.buyerBusinessId,
        'DELIVERY_GATE',
        input.destination,
      );
      return { lines, goods, destination };
    });
    const prepared = await prepareListingFreight(
      current.lines,
      current.destination,
    );
    const freight = prepared.reduce(
        (sum, p) => sum + BigInt(p.calculation.amountMinor),
        0n,
      ),
      total = current.goods + freight;
    if (total > 9223372036854775807n)
      throw new ApiError(
        400,
        'INVALID_AMOUNT',
        'The checkout total exceeds the supported amount',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: checkoutFreightPreviewResultSchema.parse({
        buyerBusinessId: input.buyerBusinessId,
        priceSource: 'STANDARD_LISTING_PRICES',
        goodsSubtotalMinor: current.goods.toString(),
        freightTotalMinor: freight.toString(),
        totalMinor: total.toString(),
        advanceDueMinor: advanceMinor(total).toString(),
        advanceSchedule: 'UPFRONT_20_TOTAL',
        previewOnly: true,
        reservesStock: false,
        reservesVehicle: false,
        observedAt: new Date().toISOString(),
        expiresInSeconds: 300,
        tariffDemo: true,
        consignments: prepared.map((p) => ({
          sellerBusinessId: p.sellerBusinessId,
          origin: p.booking.origin,
          destination: p.booking.destination,
          packing: p.plan,
          selectedProfiles: p.declarations.map((d) => ({
            lotId: d.lotId,
            profileId: d.profileId,
            profileVersion: d.profileVersion,
            quantity: d.quantity,
          })),
          road: p.route,
          price: p.calculation,
          measurementSource: p.measurementSource,
          finalPackedMeasurementRequired: true,
        })),
      }),
    });
  }),
);
export default router;
