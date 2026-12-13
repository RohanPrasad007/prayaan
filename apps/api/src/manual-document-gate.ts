import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

export async function requireManualTripDocuments(
  client: PoolClient,
  tripId: string,
): Promise<void> {
  const result = await client.query<{ ready: boolean }>(
    'select app.manual_trip_documents_ready($1) as ready',
    [tripId],
  );
  if (result.rows[0]?.ready !== true)
    throw new ApiError(
      409,
      'MANUAL_DOCUMENT_REVIEW_REQUIRED',
      'Current driver identity, licence, and vehicle documents need independent manual review',
    );
}
