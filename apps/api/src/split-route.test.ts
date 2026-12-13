import { expect, it } from 'vitest';
import { validateSplitRouteBindings } from './split-route.js';
import type { SplitPlan } from './split-delivery-store.js';
const gate = (id: string) => ({
  city: 'Mumbai',
  address: `Gate ${id}`,
  latitude: 19,
  longitude: 73,
  sourceLocationId: id,
  sourceLocationVersion: 1,
});
const plan: SplitPlan = {
  id: 'plan',
  consignmentId: 'cargo',
  version: 1,
  approvedAt: '2026-12-12T00:00:00Z',
  drops: ['a', 'b'].map((id, sequence) => ({
    id,
    sequence,
    address: gate(id),
    plannedWeightKg: '50.000',
    plannedVolumeM3: '0.500000',
    plannedPackageCount: 5,
    items: [],
  })),
};
const stops = [
    { kind: 'PICKUP', address: gate('seller') },
    ...plan.drops.map((d) => ({
      kind: 'DROP',
      address: d.address,
      splitDropId: d.id,
    })),
  ],
  legs = [{ consignmentIds: ['cargo'] }, { consignmentIds: ['cargo'] }];
it('binds each allocation to its approved gate while retaining the parent until exactly the final drop', () => {
  expect(() => validateSplitRouteBindings([plan], stops, legs)).not.toThrow();
  expect(() =>
    validateSplitRouteBindings([plan], stops, [
      ...legs,
      { consignmentIds: ['cargo'] },
    ]),
  ).toThrow('final allocation');
});
it('rejects missing, duplicate, foreign, reordered and moved allocation gates', () => {
  for (const changed of [
    stops.slice(0, 2),
    [stops[0]!, stops[2]!, stops[1]!],
    [stops[0]!, stops[1]!, stops[1]!],
    [stops[0]!, { ...stops[1]!, splitDropId: 'foreign' }, stops[2]!],
    [
      stops[0]!,
      { ...stops[1]!, address: { ...gate('a'), sourceLocationVersion: 2 } },
      stops[2]!,
    ],
    [
      stops[0]!,
      { ...stops[1]!, address: { ...gate('a'), latitude: 19.001 } },
      stops[2]!,
    ],
  ])
    expect(() => validateSplitRouteBindings([plan], changed, legs)).toThrow();
  expect(() =>
    validateSplitRouteBindings([plan], stops, [
      { consignmentIds: ['cargo'] },
      { consignmentIds: [] },
    ]),
  ).toThrow('stays onboard');
});
