import {
  roadSegments,
  authoritativeRoad,
  type RoadSegment,
} from './road-provenance';

export interface RoadStop {
  id: string;
  sequence: number;
  kind: string;
  address: Record<string, unknown>;
}
export function mapPoint(value: unknown): [number, number] | undefined {
  if (!value || typeof value !== 'object') return;
  const p = value as Record<string, unknown>;
  if (
    typeof p.latitude !== 'number' ||
    !Number.isFinite(p.latitude) ||
    p.latitude < 5 ||
    p.latitude > 39 ||
    typeof p.longitude !== 'number' ||
    !Number.isFinite(p.longitude) ||
    p.longitude < 67 ||
    p.longitude > 99
  )
    return;
  return [p.latitude, p.longitude];
}
/** Revalidate at the rendering boundary, including the shared aggregate budgets. */
export function routeMapModel(segments: RoadSegment[], stops: RoadStop[]) {
  const safe = roadSegments(segments as unknown as Record<string, unknown>[]);
  const lines = safe
    .filter((s) => authoritativeRoad(s) && s.geometry)
    .map((s) => ({
      id: s.id,
      sequence: s.sequence,
      points: s.geometry!.coordinates.map(
        ([longitude, latitude]): [number, number] => [latitude, longitude],
      ),
    }));
  const orderedStops = [...stops].sort((a, b) => a.sequence - b.sequence);
  const markers = orderedStops.flatMap((s, index) => {
    const point = mapPoint(s.address);
    return point ? [{ ...s, number: index + 1, point }] : [];
  });
  return {
    segments: safe,
    lines,
    orderedStops,
    markers,
    bounds: [...lines.flatMap((l) => l.points), ...markers.map((s) => s.point)],
  };
}
export function endpointStops(
  origin: unknown,
  destination: unknown,
): RoadStop[] {
  return [origin, destination].map((value, sequence) => {
    const a =
      value && typeof value === 'object'
        ? (value as Record<string, unknown>)
        : {};
    return {
      id: sequence ? 'delivery' : 'pickup',
      sequence,
      kind: sequence ? 'DROP' : 'PICKUP',
      address: {
        ...a,
        locationName: a.locationName ?? a.label,
        address: a.address ?? a.address_line ?? a.addressLine,
        pincode: a.pincode ?? a.pin_code ?? a.pinCode,
      },
    };
  });
}
