import { expect, it } from 'vitest';
import { validateRouteStopLinkage } from './route-stop-linkage.js';

const cargo = [{ id: 'one', origin: { city: 'Mumbai', address: 'Warehouse Gate 2', pincode: '400001',
  latitude: 19.07, longitude: 72.87 },
destination: { city: 'Navi Mumbai', address: 'APMC Market', pincode: '400703' } }];
const stops = [
  { kind: 'PICKUP' as const, address: { ...cargo[0]!.origin } },
  { kind: 'DROP' as const, address: { ...cargo[0]!.destination } },
];
const legs = [{ consignmentIds: ['one'] }];

it('accepts booked pickup and delivery stops with the saved details', () => {
  expect(() => validateRouteStopLinkage(cargo, stops, legs)).not.toThrow();
});

it.each([
  [{ ...stops[0]!, address: { ...stops[0]!.address, city: 'Delhi' } }, stops[1]!],
  [{ ...stops[0]!, address: { city: 'Mumbai' } }, stops[1]!],
  [stops[0]!, { ...stops[1]!, address: { ...stops[1]!.address, pincode: '302001' } }],
  [{ ...stops[0]!, kind: 'DROP' as const }, stops[1]!],
])('rejects a route stop that contradicts the booked shipment', (...changed) => {
  expect(() => validateRouteStopLinkage(cargo, changed, legs)).toThrow(/booked consignment locations/);
});

it('checks each pooled cargo against its first pickup and final drop', () => {
  const second = { id: 'two', origin: { city: 'Thane', address: 'Gate B' },
    destination: { city: 'Pune', address: 'Buyer dock' } };
  const pooledStops = [stops[0]!, { kind: 'PICKUP' as const, address: second.origin },
    { kind: 'DROP' as const, address: cargo[0]!.destination },
    { kind: 'DROP' as const, address: second.destination }];
  const pooledLegs = [{ consignmentIds: ['one'] }, { consignmentIds: ['one', 'two'] },
    { consignmentIds: ['two'] }];
  expect(() => validateRouteStopLinkage([...cargo, second], pooledStops, pooledLegs)).not.toThrow();
  expect(() => validateRouteStopLinkage([...cargo, second],
    [pooledStops[0]!, pooledStops[1]!, pooledStops[3]!, pooledStops[2]!], pooledLegs))
    .toThrow(/booked consignment locations/);
});

it('requires actual booked origins and destinations rather than accepting missing values', () => {
  expect(() => validateRouteStopLinkage([{ ...cargo[0]!, origin: {} }], stops, legs))
    .toThrow(/booked pickup and delivery/);
});

it('requires the same saved location identity and version, not merely matching text', () => {
  const identity = { sourceLocationId: 'f22ca8ad-207e-4df2-b742-c15cc437358d',
    sourceLocationVersion: 3 };
  const booked = [{ ...cargo[0]!, origin: { ...cargo[0]!.origin, ...identity } }];
  expect(() => validateRouteStopLinkage(booked, stops, legs)).toThrow(/booked consignment locations/);
  expect(() => validateRouteStopLinkage(booked,
    [{ ...stops[0]!, address: { ...stops[0]!.address, ...identity } }, stops[1]!], legs))
    .not.toThrow();
  expect(() => validateRouteStopLinkage(booked,
    [{ ...stops[0]!, address: { ...stops[0]!.address, ...identity,
      sourceLocationVersion: 4 } }, stops[1]!], legs))
    .toThrow(/booked consignment locations/);
});
