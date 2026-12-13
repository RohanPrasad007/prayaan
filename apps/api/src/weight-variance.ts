export type WeightClassification =
  'EXACT' | 'WITHIN' | 'ABOVE' | 'UNCONFIGURED' | 'NO_BASELINE';

function grams(value: number): bigint {
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000_000) {
    throw new RangeError('Weight must be a finite nonnegative kilogram value');
  }
  const scaled = value * 1000;
  const rounded = Math.round(scaled);
  if (!Number.isSafeInteger(rounded) || Math.abs(scaled - rounded) > 0.000001) {
    throw new RangeError('Weight precision must be at most one gram');
  }
  return BigInt(rounded);
}

export function assessWeightVariance(
  baselineKg: number,
  actualKg: number,
  toleranceBp: number | null,
): {
  deltaKg: string;
  deltaPercent: string | null;
  classification: WeightClassification;
} {
  const baseline = grams(baselineKg);
  const actual = grams(actualKg);
  if (
    toleranceBp !== null &&
    (!Number.isInteger(toleranceBp) || toleranceBp < 0 || toleranceBp > 10000)
  ) {
    throw new RangeError('Tolerance must be an integer basis-point value');
  }
  const delta = actual - baseline;
  const absolute = delta < 0n ? -delta : delta;
  const deltaKg = `${delta < 0n ? '-' : ''}${absolute / 1000n}.${(absolute % 1000n).toString().padStart(3, '0')}`;
  const scaledPercent =
    baseline === 0n ? null : (absolute * 10000n + baseline / 2n) / baseline;
  const deltaPercent =
    scaledPercent === null
      ? null
      : `${delta < 0n ? '-' : ''}${scaledPercent / 100n}.${(scaledPercent % 100n).toString().padStart(2, '0')}`;
  const classification: WeightClassification =
    baseline === 0n
      ? 'NO_BASELINE'
      : delta === 0n
        ? 'EXACT'
        : toleranceBp === null
          ? 'UNCONFIGURED'
          : absolute * 10000n <= baseline * BigInt(toleranceBp)
            ? 'WITHIN'
            : 'ABOVE';
  return { deltaKg, deltaPercent, classification };
}

/** Profile capacity allowance is not a commodity/scale reference, even when numbers match. */
export function assessRecordedWeight(
  baselineKg: number,
  actualKg: number,
  toleranceBp: number | null,
  baselineKind: 'ORDERED' | 'LOADED' | 'PROFILE_ALLOWANCE',
) {
  const result = assessWeightVariance(
    baselineKg,
    actualKg,
    baselineKind === 'PROFILE_ALLOWANCE' ? null : toleranceBp,
  );
  return baselineKind === 'PROFILE_ALLOWANCE'
    ? { ...result, classification: 'NO_BASELINE' as const, deltaPercent: null }
    : result;
}
