import { describe, expect, it } from 'vitest';
import {
  cargoPriceFingerprint,
  estimatedDurationSeconds,
  parsePlatformTariff,
  pilotTariff,
  pooledDeliveryEstimates,
  pricePlatformCargo,
} from './platform-tariff.js';
describe('approved platform tariff', () => {
  it.each([
    [4.4, '66000'],
    [4.9, '73500'],
    [5.7, '85500'],
  ])(
    'prices %s m³ using exact decimal share without floating-point overcharging',
    (volume, amountMinor) => {
      expect(
        pricePlatformCargo(100000, 100, Number(volume), 3600),
      ).toMatchObject({ amountMinor, calculationVersion: 2 });
    },
  );
  it('still rounds a real fractional billing share upward', () => {
    expect(pricePlatformCargo(100000, 100, 4.4001, 3600)).toMatchObject({
      shareBp: 1101,
      amountMinor: '66060',
    });
  });
  it('updates each pooled receiver ETA with driving buffer, remaining stop service and extra waiting', () => {
    const estimates = pooledDeliveryEstimates(
      {
        dropIds: ['buyer-a', 'buyer-b'],
        remainingLegs: [
          { durationSeconds: 100 },
          { durationSeconds: 200 },
          { durationSeconds: 300 },
        ],
      },
      0,
      10,
    );
    expect(
      estimates.map((e) => [
        e.consignmentId,
        new Date(e.estimatedDeliveryAt).getTime(),
      ]),
    ).toEqual([
      ['buyer-a', 4560 * 1000],
      ['buyer-b', 6720 * 1000],
    ]);
  });
  it('prices a tonne over 50 km at 20% medium capacity, with buffered time and two service stops', () => {
    expect(pricePlatformCargo(50000, 1000, 2, 3600)).toMatchObject({
      amountMinor: '40000',
      shareBp: 2000,
      tier: { id: 'MEDIUM' },
      estimatedSeconds: 7920,
    });
  });
  it('uses volume when bulky cargo needs more space than its weight share', () => {
    expect(pricePlatformCargo(50000, 100, 10, 3600)).toMatchObject({
      amountMinor: '75000',
      shareBp: 2500,
      tier: { id: 'LARGE' },
    });
  });
  it('chooses the lowest fitting amount with minimums, including exact boundaries', () => {
    expect(pricePlatformCargo(1000, 1000, 6, 300)).toMatchObject({
      amountMinor: '15000',
      tier: { id: 'SMALL' },
      shareBp: 10000,
    });
    expect(pricePlatformCargo(1000, 1001, 6, 300).tier.id).toBe('MEDIUM');
    expect(pricePlatformCargo(1000, 5001, 20, 300).tier.id).toBe('LARGE');
  });
  it.each([
    [0, 100, 1, 300],
    [1000, 0, 1, 300],
    [1000, 100, 0, 300],
    [1000, 100, 1, 0],
    [1000, NaN, 1, 300],
    [1000, 10001, 1, 300],
    [1000, 1, 41, 300],
  ])('rejects missing or unsupported pricing inputs %j', (...args) => {
    expect(() =>
      pricePlatformCargo(...(args as [number, number, number, number])),
    ).toThrow();
  });
  it('supports versioned configurable rates and validates capacities and bounds', () => {
    const changed = {
      ...pilotTariff,
      tiers: pilotTariff.tiers.map((t) => ({
        ...t,
        rateMinorPerKm: t.rateMinorPerKm * 2,
      })),
    };
    expect(
      pricePlatformCargo(
        50000,
        1000,
        2,
        3600,
        parsePlatformTariff(JSON.stringify(changed)),
      ).amountMinor,
    ).toBe('60000');
    expect(
      pricePlatformCargo(50000, 1000, 2, 3600, changed).tariffVersion,
    ).not.toBe(pricePlatformCargo(50000, 1000, 2, 3600).tariffVersion);
    expect(() => parsePlatformTariff('{')).toThrow();
    expect(() =>
      parsePlatformTariff(
        JSON.stringify({ ...pilotTariff, travelBufferBp: -1 }),
      ),
    ).toThrow();
    expect(() =>
      parsePlatformTariff(
        JSON.stringify({
          ...pilotTariff,
          tiers: [pilotTariff.tiers[1], pilotTariff.tiers[0]],
        }),
      ),
    ).toThrow();
  });
  it('is monotonic across capacity boundaries, charging more space or distance never less', () => {
    for (const distance of [1000, 50000, 100000]) {
      let last = 0;
      for (const weight of [
        1, 100, 999, 1000, 1001, 4999, 5000, 5001, 9999, 10000,
      ]) {
        const current = Number(
          pricePlatformCargo(distance, weight, 2, 300).amountMinor,
        );
        expect(current).toBeGreaterThanOrEqual(last);
        last = current;
      }
    }
  });
  it('pins cargo and gates but ignores unrelated lifecycle version changes', () => {
    const c = {
      origin: { latitude: 1, longitude: 2 },
      destination: { latitude: 3, longitude: 4 },
      weight_kg: '1000',
      volume_m3: '2',
      packing_version: 1,
    };
    expect(cargoPriceFingerprint(c)).toBe(
      cargoPriceFingerprint({ ...c, weight_kg: 1000, version: 5 }),
    );
    expect(cargoPriceFingerprint(c)).not.toBe(
      cargoPriceFingerprint({ ...c, volume_m3: 3 }),
    );
    expect(cargoPriceFingerprint(c)).not.toBe(
      cargoPriceFingerprint({
        ...c,
        destination: { latitude: 3, longitude: 5 },
      }),
    );
  });
  it('does not add another order to an existing cargo price; stop allowances affect ETA only', () => {
    expect(estimatedDurationSeconds(3600, 3)).toBe(9720);
    const before = pricePlatformCargo(50000, 1000, 2, 3600);
    expect(pricePlatformCargo(50000, 1000, 2, 7200).amountMinor).toBe(
      before.amountMinor,
    );
  });
});
