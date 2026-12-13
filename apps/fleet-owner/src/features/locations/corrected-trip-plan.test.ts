import { expect, it } from 'vitest';
import { correctedGateLegs, correctedGateStops } from './corrected-trip-plan';
const gate = (id: string) => ({
  sourceLocationId: id,
  sourceLocationVersion: 2,
  confirmationStatus: 'USER_CONFIRMED',
  latitude: 19,
  longitude: 73,
});
const cargo = [
  { id: 'a', origin: gate('pickup'), destination: gate('drop-a') },
  { id: 'b', origin: gate('pickup'), destination: gate('drop-b') },
];
it('merges the exact shared saved gate and derives real consignment IDs on each occupied leg', () => {
  const stops = correctedGateStops(cargo);
  expect(stops).toHaveLength(3);
  expect(correctedGateLegs(cargo, stops)).toEqual([
    { consignmentIds: ['a', 'b'] },
    { consignmentIds: ['b'] },
  ]);
});
it('rejects a drop before pickup and never invents legacy coordinates', () => {
  const stops = correctedGateStops(cargo);
  expect(() =>
    correctedGateLegs(cargo, [stops[1]!, stops[0]!, stops[2]!]),
  ).toThrow('pickup must come before');
  expect(() =>
    correctedGateStops([{ ...cargo[0]!, origin: { city: 'Mumbai' } }]),
  ).toThrow('No coordinates will be inferred');
});

it('retains allocation identity and full conservative capacity through the final split gate', () => {
  const split = [
    {
      id: 'a',
      origin: gate('pickup'),
      destination: gate('end'),
      split_plan: {
        drops: [
          { id: 'first', sequence: 0, address: gate('middle') },
          { id: 'last', sequence: 1, address: gate('end') },
        ],
      },
    },
  ];
  const stops = correctedGateStops(split);
  expect(stops.map((s) => s.splitDropId)).toEqual([undefined, 'first', 'last']);
  expect(correctedGateLegs(split, stops)).toEqual([
    { consignmentIds: ['a'] },
    { consignmentIds: ['a'] },
  ]);
  expect(() =>
    correctedGateLegs(split, [stops[0]!, stops[2]!, stops[1]!]),
  ).toThrow('approved order');
});
