import { randomUUID } from 'node:crypto';
import * as db from '../db.js';
import { withCurrentAssignedTripFixture } from './current-assigned-trip-http-fixture.js';
import { withCurrentCommerceFixture } from './current-commerce-http-fixture.js';

type FleetFixture = Parameters<
  Parameters<typeof withCurrentAssignedTripFixture>[1]
>[0];
type CommerceFixture = Parameters<
  Parameters<typeof withCurrentCommerceFixture>[1]
>[0];

/** Explicit downstream order/cargo/trip state for authorization/read contracts.
 * Current identities/approvals are real APIs; booking/dispatch are not exercised. */
export async function withCurrentTripCargoFixture(
  options: {
    base: string;
    codeForEmail: (email: string) => string | undefined;
  },
  run: (f: {
    fleet: FleetFixture;
    commerce: CommerceFixture;
    order: string;
    cargo: string;
  }) => Promise<void>,
) {
  await withCurrentAssignedTripFixture(options, async (fleet) => {
    await withCurrentCommerceFixture(options, async (commerce) => {
      try {
        const order = (
          await db.adminPool.query(
            `insert into app.orders(public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
           values($1,$2,27000,27000,5400) returning id`,
            [`ORD-SCOPED-${randomUUID()}`, commerce.businesses[1]],
          )
        ).rows[0].id as string;
        await db.adminPool.query(
          `insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
           values($1,$2,$3,'Controlled saved cargo','KG',2.7,10000,27000)`,
          [order, commerce.businesses[0], commerce.lot],
        );
        const cargo = (
          await db.adminPool.query(
            `insert into app.consignments(public_ref,order_id,seller_business_id,status,is_cargo_ready)
           values($1,$2,$3,'ASSIGNED',false) returning id`,
            [`CON-SCOPED-${randomUUID()}`, order, commerce.businesses[0]],
          )
        ).rows[0].id as string;
        await db.adminPool.query(
          'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2)',
          [fleet.trip, cargo],
        );
        await run({ fleet, commerce, order, cargo });
      } finally {
        await db.adminPool.query(
          'delete from app.trip_consignments where trip_id=$1',
          [fleet.trip],
        );
      }
    });
  });
}
