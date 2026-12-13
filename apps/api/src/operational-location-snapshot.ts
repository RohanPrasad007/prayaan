import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ApiError } from './http.js';

export const savedLocationSelection = z.strictObject({
  locationId: z.uuid(),
  version: z.number().int().positive(),
});

/** Resolve a current, owner-confirmed business location inside the booking transaction. */
export async function bookingLocationSnapshot(
  client: PoolClient,
  businessId: string,
  kind: 'PICKUP_GATE' | 'DELIVERY_GATE' | 'OPERATING_BASE',
  input: unknown,
): Promise<unknown> {
  if (!input || typeof input !== 'object') return input;
  if (!('locationId' in input)) {
    if (
      'sourceLocationId' in input ||
      'sourceLocationVersion' in input ||
      'confirmationStatus' in input ||
      'confirmedBy' in input ||
      'confirmedAt' in input
    ) {
      throw new ApiError(
        400,
        'INVALID_LOCATION_PROVENANCE',
        'Saved location provenance is set by the server',
      );
    }
    // Legacy text/pins remain usable, but may never self-certify provenance.
    return {
      ...input,
      source: 'MANUAL_TEXT',
      precision: 'UNKNOWN',
      confirmationStatus: 'UNCONFIRMED',
    };
  }
  const selection = savedLocationSelection.safeParse(input);
  if (!selection.success)
    throw new ApiError(
      400,
      'INVALID_LOCATION_SELECTION',
      'Choose one saved location version',
    );
  const result = await client.query(
    `select l.current_version,v.* from app.business_locations l
     join app.business_location_versions v on v.location_id=l.id and v.version=$3
     where l.id=$1 and l.business_id=$2 and l.kind=$4 and l.archived_at is null for share of l`,
    [selection.data.locationId, businessId, selection.data.version, kind],
  );
  const row = result.rows[0];
  if (!row)
    throw new ApiError(
      404,
      'LOCATION_NOT_FOUND',
      'Saved business location not found',
    );
  if (row.current_version !== selection.data.version) {
    throw new ApiError(
      409,
      'STALE_LOCATION_VERSION',
      'Reload the saved location before booking',
    );
  }
  if (
    row.confirmation_status !== 'USER_CONFIRMED' ||
    row.latitude == null ||
    row.longitude == null
  ) {
    throw new ApiError(
      409,
      'LOCATION_UNCONFIRMED',
      'Confirm the operational pin before booking',
    );
  }
  const address =
    row.address_line ??
    [row.building, row.gate, row.landmark]
      .filter(
        (value): value is string =>
          typeof value === 'string' && value.length > 0,
      )
      .join(', ');
  return {
    locationName: row.label,
    city: row.city,
    state: row.state ?? undefined,
    district: row.district ?? undefined,
    locality: row.locality ?? undefined,
    address: address.length >= 5 ? address : undefined,
    addressLine: row.address_line ?? undefined,
    pincode: row.pin_code ?? undefined,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    building: row.building ?? undefined,
    gate: row.gate ?? undefined,
    landmark: row.landmark ?? undefined,
    instructions: row.instructions ?? undefined,
    sourceLocationId: selection.data.locationId,
    sourceLocationVersion: selection.data.version,
    source: row.source,
    precision: row.precision,
    confirmationStatus: row.confirmation_status,
    confirmedBy: row.confirmed_by,
    confirmedAt: row.confirmed_at,
  };
}
