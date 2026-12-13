import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

async function requireDirectBankCredit(
  client: PoolClient,
  consignmentId: string,
): Promise<void> {
  const result = await client.query<{ ready: boolean }>(
    'select app.direct_bank_pickup_ready($1) as ready',
    [consignmentId],
  );
  if (result.rows[0]?.ready !== true)
    throw new ApiError(
      409,
      'BANK_CREDIT_NOT_CONFIRMED',
      'Current seller and carrier bank credit must remain confirmed before pickup',
    );
}

// Lock the order before the consignment. Quote submission and buyer acceptance
// use the same order lock, so freight cannot change while a code is issued.
export async function requirePickupFreight(
  client: PoolClient,
  consignmentId: string,
): Promise<void> {
  const result = await client.query<{ ready: boolean }>(
    'select app.lock_pickup_freight_ready($1) as ready',
    [consignmentId],
  );
  if (result.rows[0]?.ready !== true) {
    throw new ApiError(
      409,
      'FREIGHT_NOT_ACCEPTED',
      'Accept the calculated freight for every active order consignment before pickup',
    );
  }
  await requireDirectBankCredit(client, consignmentId);
}

export async function requireDriverPickupFreight(
  client: PoolClient,
  tripId: string,
  consignmentId: string,
): Promise<void> {
  const result = await client.query<{ ready: boolean }>(
    'select app.lock_driver_pickup_freight_ready($1,$2) as ready',
    [tripId, consignmentId],
  );
  if (result.rows[0]?.ready !== true) {
    throw new ApiError(
      409,
      'FREIGHT_NOT_ACCEPTED',
      'Accept the calculated freight for every active order consignment before loading or departure',
    );
  }
  await requireDirectBankCredit(client, consignmentId);
}
