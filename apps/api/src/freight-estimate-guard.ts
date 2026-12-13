import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

// Keep the order row lock through the estimate insert. Payment confirmation
// takes the same lock, so it cannot change PLACED between this check and write.
export async function requirePlacedFreightOrder(
  client: PoolClient,
  orderId: string,
): Promise<void> {
  const order = await client.query(
    'select status from app.orders where id=$1 for update',
    [orderId],
  );
  if (order.rows[0]?.status !== 'PLACED') {
    throw new ApiError(
      409,
      'INVALID_ORDER_STATE',
      'Freight estimate requires an unpaid placed order',
    );
  }
}

export async function requireQuotableFreightOrder(
  client: PoolClient,
  orderId: string,
): Promise<void> {
  const order = await client.query(
    'select status from app.orders where id=$1 for update',
    [orderId],
  );
  if (
    order.rows[0]?.status !== 'PLACED' &&
    order.rows[0]?.status !== 'CONFIRMED'
  ) {
    throw new ApiError(
      409,
      'INVALID_ORDER_STATE',
      'Carrier quotes require a placed or confirmed order',
    );
  }
  const pickupStarted = await client.query<{ started: boolean }>(
    'select app.freight_pickup_started($1) as started',
    [orderId],
  );
  if (pickupStarted.rows[0]?.started) {
    throw new ApiError(
      409,
      'PICKUP_STARTED',
      'Carrier quotes cannot change after pickup handover begins',
    );
  }
}
