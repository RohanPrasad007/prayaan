export interface GateCargo {
  id: string;
  origin: Record<string, unknown>;
  destination: Record<string, unknown>;
  split_plan?: {
    drops: { id: string; sequence: number; address: Record<string, unknown> }[];
  } | null;
}
export interface GateStop {
  key: string;
  kind: 'PICKUP' | 'DROP';
  address: Record<string, unknown>;
  cargoIds: string[];
  splitDropId?: string;
}

export function correctedGateStops(cargo: GateCargo[]): GateStop[] {
  const stops: GateStop[] = [];
  for (const kind of ['PICKUP', 'DROP'] as const)
    for (const c of cargo) {
      const deliveries =
        kind === 'DROP' && c.split_plan
          ? c.split_plan.drops.map((d) => ({
              address: d.address,
              splitDropId: d.id,
            }))
          : [
              {
                address: kind === 'PICKUP' ? c.origin : c.destination,
                splitDropId: undefined,
              },
            ];
      for (const { address, splitDropId } of deliveries) {
        if (
          !c.id ||
          address.confirmationStatus !== 'USER_CONFIRMED' ||
          !address.sourceLocationId ||
          !address.sourceLocationVersion ||
          typeof address.latitude !== 'number' ||
          typeof address.longitude !== 'number' ||
          !Number.isFinite(address.latitude) ||
          address.latitude < 5 ||
          address.latitude > 39 ||
          !Number.isFinite(address.longitude) ||
          address.longitude < 67 ||
          address.longitude > 99
        )
          throw new Error(
            'Every booked gate must be explicitly confirmed through its business correction workflow before replanning. No coordinates will be inferred.',
          );
        const key = `${kind}:${address.sourceLocationId}:${address.sourceLocationVersion}${splitDropId ? `:${splitDropId}` : ''}`;
        const existing = stops.find((s) => s.key === key);
        if (existing) existing.cargoIds.push(c.id);
        else
          stops.push({
            key,
            kind,
            address,
            cargoIds: [c.id],
            ...(splitDropId ? { splitDropId } : {}),
          });
      }
    }
  if (stops.length < 2 || stops.length > 6)
    throw new Error(
      'The current route contract supports two to six stops. This booking needs a separately reviewed plan.',
    );
  return stops;
}

export function correctedGateLegs(cargo: GateCargo[], stops: GateStop[]) {
  const spans = cargo.map((c) => {
    const pickup = stops.findIndex(
      (s) => s.kind === 'PICKUP' && s.cargoIds.includes(c.id),
    );
    const drop = stops.reduce(
      (last, s, index) =>
        s.kind === 'DROP' && s.cargoIds.includes(c.id) ? index : last,
      -1,
    );
    if (c.split_plan) {
      const allocated = stops.filter(
        (s) => s.cargoIds.includes(c.id) && s.kind === 'DROP',
      );
      if (
        allocated.length !== c.split_plan.drops.length ||
        allocated.some((s, i) => s.splitDropId !== c.split_plan!.drops[i]?.id)
      )
        throw new Error(
          'Keep every Buyer-approved split gate once and in its approved order.',
        );
    }
    if (pickup < 0 || drop <= pickup)
      throw new Error('Every pickup must come before its own delivery.');
    return { id: c.id, pickup, drop };
  });
  return stops.slice(0, -1).map((_, index) => {
    const consignmentIds = spans
      .filter((s) => s.pickup <= index && index < s.drop)
      .map((s) => s.id);
    if (!consignmentIds.length)
      throw new Error(
        'The current contract does not support an empty repositioning leg. Keep the remaining pickup before the previous final drop.',
      );
    return { consignmentIds };
  });
}
