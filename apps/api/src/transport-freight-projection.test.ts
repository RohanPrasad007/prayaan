import { expect, it } from 'vitest';
import { cargoPriceFingerprint } from './platform-tariff.js';
import { projectTransportFreight } from './transport-freight-projection.js';

const cargo = {
  origin: { latitude: 23, longitude: 72 },
  destination: { latitude: 22, longitude: 73 },
  weight_kg: '37.500',
  volume_m3: '0.2160',
  packing_version: 1,
  routing_revision: 2,
};
const price = {
  id: 'price',
  amount_minor: '9007199254740993',
  source: 'PLATFORM_TARIFF',
  accepted_at: '2026-12-10T00:00:00Z',
  pricing_snapshot: { cargoFingerprint: cargoPriceFingerprint(cargo) },
};
it('preserves exact accepted paise and planning provenance', () => {
  expect(
    projectTransportFreight({
      ...cargo,
      cargo_measurement_source: 'SELLER_DECLARED_PLANNING',
      is_cargo_ready: false,
      freight_estimate: price,
    }),
  ).toMatchObject({
    freight_amount_minor: '9007199254740993',
    freight_status: 'ACCEPTED',
    freight_estimate_id: 'price',
    freight_estimate: { amount_minor: '9007199254740993' },
    is_cargo_ready: false,
  });
});
it.each([
  { weight_kg: '38' },
  { volume_m3: '1' },
  { packing_version: 2 },
  { routing_revision: 3 },
  { destination: { latitude: 21, longitude: 74 } },
])(
  'hides stale platform amounts after cargo/gate/revision change: %j',
  (change) => {
    expect(
      projectTransportFreight({ ...cargo, ...change, freight_estimate: price }),
    ).toMatchObject({
      freight_estimate: null,
      freight_amount_minor: null,
      freight_estimate_id: null,
      freight_status: 'STALE',
    });
  },
);
it('keeps unaccepted references indicative and missing/malformed prices unavailable', () => {
  expect(
    projectTransportFreight({
      ...cargo,
      freight_estimate: { ...price, accepted_at: null },
    }).freight_status,
  ).toBe('INDICATIVE');
  expect(projectTransportFreight(cargo)).toMatchObject({
    freight_status: 'UNAVAILABLE',
    freight_amount_minor: null,
  });
  expect(
    projectTransportFreight({
      freight_estimate: {
        ...price,
        source: 'CARRIER_QUOTE',
        amount_minor: 9007199254740992,
      },
    }).freight_amount_minor,
  ).toBeNull();
});
it('does not reprice accepted carrier commitments from platform fingerprints', () => {
  expect(
    projectTransportFreight({
      ...cargo,
      routing_revision: 99,
      freight_estimate: { ...price, source: 'CARRIER_QUOTE' },
    }),
  ).toMatchObject({
    freight_status: 'ACCEPTED',
    freight_amount_minor: price.amount_minor,
  });
});
