import { createHash } from 'node:crypto';
import { ApiError } from './errors.js';

export type TariffTier = {
  id: string;
  weightKg: number;
  volumeM3: number;
  rateMinorPerKm: number;
  minimumMinor: number;
};
export type PlatformTariff = {
  tiers: TariffTier[];
  serviceMinutesPerStop: number;
  travelBufferBp: number;
};
export const pilotTariff: PlatformTariff = {
  tiers: [
    {
      id: 'SMALL',
      weightKg: 1000,
      volumeM3: 6,
      rateMinorPerKm: 2000,
      minimumMinor: 15000,
    },
    {
      id: 'MEDIUM',
      weightKg: 5000,
      volumeM3: 20,
      rateMinorPerKm: 4000,
      minimumMinor: 25000,
    },
    {
      id: 'LARGE',
      weightKg: 10000,
      volumeM3: 40,
      rateMinorPerKm: 6000,
      minimumMinor: 40000,
    },
  ],
  serviceMinutesPerStop: 30,
  travelBufferBp: 2000,
};

export function parsePlatformTariff(raw?: string): PlatformTariff {
  const value = raw ? (JSON.parse(raw) as PlatformTariff) : pilotTariff;
  if (
    !value ||
    !Array.isArray(value.tiers) ||
    !value.tiers.length ||
    value.tiers.length > 20 ||
    !Number.isSafeInteger(value.serviceMinutesPerStop) ||
    value.serviceMinutesPerStop < 0 ||
    value.serviceMinutesPerStop > 240 ||
    !Number.isSafeInteger(value.travelBufferBp) ||
    value.travelBufferBp < 0 ||
    value.travelBufferBp > 10000 ||
    value.tiers.some(
      (t) =>
        !t.id ||
        ![t.weightKg, t.volumeM3, t.rateMinorPerKm, t.minimumMinor].every(
          (n) => Number.isSafeInteger(n) && n > 0,
        ),
    ) ||
    new Set(value.tiers.map((t) => t.id)).size !== value.tiers.length ||
    value.tiers.some(
      (t, i) =>
        i > 0 &&
        (t.weightKg <= value.tiers[i - 1]!.weightKg ||
          t.volumeM3 <= value.tiers[i - 1]!.volumeM3),
    )
  )
    throw new Error('Invalid VT_PLATFORM_TARIFF_JSON');
  return value;
}
export const platformTariff = parsePlatformTariff(
  process.env.VT_PLATFORM_TARIFF_JSON,
);
export function estimatedDurationSeconds(
  travelSeconds: number,
  stops: number,
  tariff = platformTariff,
): number {
  return (
    Math.ceil((travelSeconds * (10000 + tariff.travelBufferBp)) / 10000) +
    stops * tariff.serviceMinutesPerStop * 60
  );
}
// Decimal measurements must not acquire an extra billing basis point from
// binary floating-point residue (e.g. 4.4 / 40 * 10000 > 1100).
function capacityShareBp(amount: number, capacity: number): number {
  const [coefficient, exponent = '0'] = amount.toString().split('e');
  const [whole, fraction = ''] = coefficient!.split('.');
  const places = fraction.length - Number(exponent);
  const numerator =
    BigInt(whole! + fraction) * 10000n * 10n ** BigInt(Math.max(0, -places));
  const denominator = BigInt(capacity) * 10n ** BigInt(Math.max(0, places));
  return Number((numerator + denominator - 1n) / denominator);
}
export function pricePlatformCargo(
  distanceM: number,
  weightKg: number,
  volumeM3: number,
  travelSeconds: number,
  tariff = platformTariff,
) {
  if (
    ![distanceM, travelSeconds].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    ) ||
    ![weightKg, volumeM3].every((n) => Number.isFinite(n) && n > 0)
  )
    throw new ApiError(
      409,
      'PRICING_INPUT_REQUIRED',
      'Confirmed positive cargo weight, volume and a road route are required',
    );
  const candidates = tariff.tiers
    .filter((t) => weightKg <= t.weightKg && volumeM3 <= t.volumeM3)
    .map((tier) => {
      const shareBp = Math.max(
        capacityShareBp(weightKg, tier.weightKg),
        capacityShareBp(volumeM3, tier.volumeM3),
      );
      const calculated =
        (BigInt(distanceM) * BigInt(tier.rateMinorPerKm) * BigInt(shareBp) +
          5000000n) /
        10000000n;
      const amountMinor =
        calculated > BigInt(tier.minimumMinor)
          ? calculated
          : BigInt(tier.minimumMinor);
      return { tier, shareBp, amountMinor };
    });
  if (!candidates.length)
    throw new ApiError(
      409,
      'TARIFF_CAPACITY_EXCEEDED',
      'Cargo exceeds the published pilot capacity; do not book an unsupported price',
    );
  candidates.sort((a, b) =>
    a.amountMinor < b.amountMinor ? -1 : a.amountMinor > b.amountMinor ? 1 : 0,
  );
  const { tier, shareBp, amountMinor } = candidates[0]!;
  return {
    amountMinor: amountMinor.toString(),
    distanceM,
    travelSeconds,
    estimatedSeconds: estimatedDurationSeconds(travelSeconds, 2, tariff),
    shareBp,
    tier,
    tariffVersion: createHash('sha256')
      .update(JSON.stringify({ calculationVersion: 2, tariff }))
      .digest('hex')
      .slice(0, 16),
    calculationVersion: 2,
    serviceMinutesPerStop: tariff.serviceMinutesPerStop,
    travelBufferBp: tariff.travelBufferBp,
    demo: true,
    currency: 'INR',
    tollsIncluded: false,
  };
}
export function cargoPriceFingerprint(cargo: Record<string, unknown>): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        cargo.origin,
        cargo.destination,
        Number(cargo.weight_kg),
        Number(cargo.volume_m3),
        cargo.packing_version,
        ...(Number(cargo.routing_revision) > 0 ? [cargo.routing_revision] : []),
      ]),
    )
    .digest('hex');
}

export function pooledDeliveryEstimates(
  plan: { dropIds: string[]; remainingLegs: { durationSeconds: number }[] },
  now = Date.now(),
  waitingMinutes = 0,
) {
  let elapsed = waitingMinutes * 60;
  return plan.remainingLegs.flatMap((leg, index) => {
    elapsed += estimatedDurationSeconds(leg.durationSeconds, 1);
    return index === 0
      ? []
      : [
          {
            consignmentId: plan.dropIds[index - 1]!,
            estimatedDeliveryAt: new Date(now + elapsed * 1000).toISOString(),
          },
        ];
  });
}
