export function measuredKg(net: string, gross = '', tare = '') {
  const parse = (value: string) =>
    /^(?:0|[1-9]\d*)(?:\.\d{1,3})?$/.test(value.trim()) ? Number(value) : NaN;
  const actualWeightKg = parse(net);
  if (!Number.isFinite(actualWeightKg) || actualWeightKg < 0)
    throw new Error('Enter net kilograms with at most three decimal places.');
  if ((gross.trim() === '') !== (tare.trim() === ''))
    throw new Error('Enter both gross and tare, or leave both blank.');
  if (!gross.trim()) return { actualWeightKg };
  const grossWeightKg = parse(gross),
    tareWeightKg = parse(tare);
  if (
    !Number.isFinite(grossWeightKg) ||
    !Number.isFinite(tareWeightKg) ||
    grossWeightKg < tareWeightKg ||
    Math.abs(grossWeightKg - tareWeightKg - actualWeightKg) > 0.000001
  )
    throw new Error('Net weight must equal gross minus tare, in kilograms.');
  return { actualWeightKg, grossWeightKg, tareWeightKg };
}
export function weightKg(value: number, unit: string): number {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    !['KG', 'MT'].includes(unit.toUpperCase())
  )
    throw new Error('Weight must use KG or MT, not package/item units.');
  const kg = value * (unit.toUpperCase() === 'MT' ? 1000 : 1);
  if (Math.abs(kg * 1000 - Math.round(kg * 1000)) > 0.00001)
    throw new Error('Weight precision must be no finer than one gram.');
  return Math.round(kg * 1000) / 1000;
}
export function weightAssessmentLabel(value?: {
  classification: string;
  baselineKind?: string;
  firstMeasurementAccepted?: boolean;
  policyId?: string | null;
  policyVersion?: number | null;
  deltaKg?: number;
  deltaPercent?: number | null;
}) {
  if (!value)
    return 'Server tolerance assessment pending. No tolerance is assumed.';
  if (
    value.classification === 'NO_BASELINE' &&
    value.firstMeasurementAccepted === true
  )
    return 'First pickup scale measurement recorded. This actual weight is the reference for delivery; the packing allowance remains a capacity estimate, not a measured variance.';
  if (value.baselineKind === 'PROFILE_ALLOWANCE' && (value.deltaKg ?? 0) > 0)
    return 'Measured weight exceeds the reserved packing allowance. Fleet must review cargo fit before departure; this is not a measured shortage or payment adjustment.';
  if (value.classification === 'NO_BASELINE')
    return 'No measured weight reference is available. Profile allowances reserve capacity; they are not measured shortages or payment-adjustment evidence. Fleet review is required.';
  if (value.classification === 'EXACT')
    return 'Scale weight matches the reference (EXACT; 0 kg variance). Item quantities and packages are checked separately.';
  return `Server assessment: ${value.classification}. Policy ${value.policyVersion ? `v${value.policyVersion}` : value.policyId || 'unconfigured'}. Variance ${value.deltaKg ?? 'unknown'} kg (${value.deltaPercent ?? 'unknown'}%).`;
}

export const isProfileAllowance = (source?: string) =>
  source === 'SELLER_PROFILE_CONFIRMED' ||
  source === 'SELLER_SHIPMENT_PACKING_CONFIRMED';
