import { ApiError } from './errors.js';
/** Never reinterpret an accepted physical sale unit using a subsequently edited lot. */
export function requireOfferUnitSnapshot(
  snapshot: unknown,
  lots: Map<string, Record<string, unknown>>,
): void {
  const rows =
    snapshot && typeof snapshot === 'object' && 'items' in snapshot
      ? (snapshot as { items: unknown }).items
      : null;
  if (
    !Array.isArray(rows) ||
    rows.length !== lots.size ||
    new Set(rows.map((r) => r?.lotId)).size !== rows.length ||
    rows.some(
      (r) =>
        !r ||
        typeof r.lotId !== 'string' ||
        typeof r.unitCode !== 'string' ||
        !r.unitCode.trim() ||
        !lots.has(r.lotId),
    )
  )
    throw new ApiError(
      409,
      'OFFER_UNIT_SNAPSHOT_REQUIRED',
      'Historical sale units are incomplete. Review a complete new counteroffer before acceptance or conversion.',
    );
  if (rows.some((row) => lots.get(row.lotId)?.unit_code !== row.unitCode))
    throw new ApiError(
      409,
      'OFFER_UNITS_CHANGED',
      'A listing sale unit changed since these terms were proposed. Renegotiate explicitly before acceptance or conversion.',
    );
}
