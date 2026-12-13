import type { QuantityRecord, QuantityStage } from '@/src/models/evidence';
import type { ManifestConsignment } from './loadManifest';

const format = (value: number) =>
  value.toLocaleString('en-IN', { maximumFractionDigits: 4 });
/** Compare each unit separately: item counts, scale weight and packages are independent. */
export function measurementReview(input: {
  manifest: ManifestConsignment;
  stage: QuantityStage;
  items: NonNullable<QuantityRecord['items']>;
  weightKg: number;
  baselineWeightKg?: number;
  packages: number;
  baselinePackages?: number;
}) {
  const reference = input.stage === 'pickup' ? 'ordered' : 'loaded';
  const actualLabel = input.stage === 'pickup' ? 'loaded' : 'delivered';
  const differences: string[] = [];
  const lines = input.manifest.items.map((line) => {
    const actual = input.items.find(
      (i) => i.orderItemId === line.orderItemId,
    )?.actualQuantity;
    const rawBaseline =
      input.stage === 'pickup' ? line.orderedQuantity : line.loadedQuantity;
    if (actual === undefined || rawBaseline === null)
      throw new Error('Complete item counts are required for review.');
    const baseline = Number(rawBaseline);
    const delta = Math.round((actual - baseline) * 10000) / 10000;
    const comparison = `${line.label}: ${reference} ${format(baseline)} ${line.unitCode} → ${actualLabel} ${format(actual)} ${line.unitCode}`;
    const text = `${comparison} (difference ${delta > 0 ? '+' : ''}${format(delta)} ${line.unitCode})`;
    if (delta !== 0) differences.push(text);
    return text;
  });
  const weightLine = `Cargo weight for this order: ${format(input.weightKg)} kg${input.baselineWeightKg === undefined ? '' : `; ${reference} reference ${format(input.baselineWeightKg)} kg`}`;
  if (
    input.baselineWeightKg !== undefined &&
    input.weightKg !== input.baselineWeightKg
  )
    differences.push(weightLine);
  const packageLine = `Packages: ${input.packages}${input.baselinePackages === undefined ? '' : `; ${reference} reference ${input.baselinePackages}`}`;
  if (
    input.baselinePackages !== undefined &&
    input.packages !== input.baselinePackages
  )
    differences.push(packageLine);
  return {
    summary: [...lines, weightLine, packageLine].join('\n'),
    differences,
  };
}
export function measurementReviewMessage(differences: string[]) {
  return `The server requires Fleet review.${differences.length ? `\n\nRecorded differences:\n${differences.join('\n')}` : '\nRefresh the recorded measurement and ask Fleet to review its assessment.'}\n\nThe measurement is saved. Do not submit a replacement or treat this as approval to continue.`;
}
