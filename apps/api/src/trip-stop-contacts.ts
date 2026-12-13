import { consignmentWithContactView } from './shipment-contacts.js';

type Stop = { id: string; sequence: number; kind: string; [key: string]: unknown };
type Leg = { from_stop_id: string; to_stop_id: string; allocations?: Array<{ consignmentId: string }> };
type Consignment = { id: string; origin: unknown; destination: unknown; [key: string]: unknown };

// Route legs identify cargo on each segment. A pickup is cargo newly present
// on the outgoing leg; a drop is cargo absent from the outgoing leg. Return
// every candidate with its consignment ID instead of guessing one phone.
export function projectStopContacts(stops: Stop[], legs: Leg[], consignments: Consignment[]) {
  const byId = new Map(consignments.map((row) => [row.id, consignmentWithContactView(row)]));
  const incoming = new Map<string, Set<string>>();
  const outgoing = new Map<string, Set<string>>();
  for (const leg of legs) {
    const ids = new Set((leg.allocations ?? []).map((item) => item.consignmentId));
    outgoing.set(leg.from_stop_id, ids);
    incoming.set(leg.to_stop_id, ids);
  }
  return stops.map((stop) => {
    const before = incoming.get(stop.id) ?? new Set<string>();
    const after = outgoing.get(stop.id) ?? new Set<string>();
    const candidates = stop.kind === 'PICKUP'
      ? [...after].filter((id) => !before.has(id))
      : stop.kind === 'DROP' ? [...before].filter((id) => !after.has(id)) : [];
    return { ...stop, contactCandidates: candidates.sort().flatMap((id) => {
      const cargo = byId.get(id);
      if (!cargo) return [];
      const location = stop.kind === 'PICKUP' ? cargo.origin : cargo.destination;
      return [{ consignmentId: id, contact: location }];
    }) };
  });
}
