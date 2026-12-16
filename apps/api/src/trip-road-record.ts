import { createDocumentTranslator } from './document-copy.js';
/** Printable provenance, without re-running routing or altering historical trips. */
export function tripRoadRecord(
  rows: Record<string, unknown>[],
  tripVersion: number,
) {
  const legs = rows
    .map((row) => {
      const distance = row.distance_m,
        duration = row.duration_seconds;
      const observedAt =
        row.road_observed_at instanceof Date
          ? row.road_observed_at.toISOString()
          : row.road_observed_at;
      const authoritative =
        row.source === 'ROAD_PROVIDER' &&
        ['GEOAPIFY', 'OPENROUTESERVICE'].includes(String(row.road_provider)) &&
        ['drive', 'driving-car'].includes(String(row.road_profile)) &&
        typeof distance === 'number' &&
        Number.isFinite(distance) &&
        distance >= 0 &&
        typeof duration === 'number' &&
        Number.isFinite(duration) &&
        duration > 0 &&
        typeof observedAt === 'string' &&
        Number.isFinite(Date.parse(observedAt));
      return {
        sequence: Number(row.sequence),
        source: String(row.source ?? 'UNKNOWN'),
        authoritative,
        distanceM: authoritative ? (distance as number) : null,
        durationSeconds: authoritative ? (duration as number) : null,
        provider: authoritative ? String(row.road_provider) : null,
        profile: authoritative ? String(row.road_profile) : null,
        observedAt: authoritative ? (observedAt as string) : null,
        routeVersion:
          typeof row.route_version === 'number' ? row.route_version : null,
      };
    })
    .sort((a, b) => a.sequence - b.sequence);
  const complete = legs.length > 0 && legs.every((l) => l.authoritative);
  return {
    tripVersion,
    status: complete ? ('AVAILABLE' as const) : ('INCOMPLETE' as const),
    distanceM: complete ? legs.reduce((sum, l) => sum + l.distanceM!, 0) : null,
    legs,
    notice:
      'Saved directed car-profile road data; not truck certification. Coverage radius is separate. Data © Geoapify / Openrouteservice, © OpenStreetMap contributors.',
  };
}

export function printableBookedGate(
  value: unknown,
  language: unknown = 'en',
): string {
  const t = createDocumentTranslator(language);
  const a =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  const text = [
    'locationName',
    'addressLine',
    'address',
    'building',
    'gate',
    'landmark',
    'locality',
    'city',
    'state',
    'pincode',
  ]
    .map((key) => a[key])
    .filter((v) => typeof v === 'string' && v.trim())
    .join(', ');
  return t('bookedGate', {
    address: text || t('addressIncomplete'),
    id: a.sourceLocationId ?? t('legacy'),
    version: a.sourceLocationVersion ?? t('unknown'),
    confirmation: a.confirmationStatus ?? 'UNCONFIRMED',
    source: a.source ?? 'UNKNOWN',
    latitude: a.latitude ?? t('missing'),
    longitude: a.longitude ?? t('missing'),
  });
}
