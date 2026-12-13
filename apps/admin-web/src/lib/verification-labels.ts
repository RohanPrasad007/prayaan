export const documentLabels: Record<string, string> = {
  AADHAAR_FRONT: 'Aadhaar front',
  AADHAAR_BACK: 'Aadhaar back',
  DRIVING_LICENSE: 'Driving licence',
  REGISTRATION_CERTIFICATE: 'Registration certificate (RC)',
  FITNESS_CERTIFICATE: 'Fitness certificate',
  INSURANCE_POLICY: 'Insurance policy',
  POLLUTION_UNDER_CONTROL: 'Pollution certificate (PUC)',
  NATIONAL_PERMIT: 'National permit',
};
export function documentLabel(type: string) {
  return documentLabels[type] ?? type.replaceAll('_', ' ').toLowerCase();
}
export function approvalBlocker(value: string) {
  const separator = value.indexOf(':');
  const text =
    separator < 0
      ? value
      : `${documentLabel(value.slice(0, separator))}${value.slice(separator)}`;
  return text
    .replace(
      'current independent manual review required',
      'review or renew this document',
    )
    .replace(
      'submitted evidence required',
      'ask the owner to finish the upload',
    );
}
export function documentStatus(doc: {
  uploaded: boolean;
  current: boolean;
  reviewDecision: string | null;
}) {
  if (!doc.uploaded) return 'Missing or upload incomplete';
  if (doc.current) return 'Reviewed';
  if (doc.reviewDecision === 'REJECTED') return 'Rejected';
  if (doc.reviewDecision === 'SUSPECTED_FORGERY')
    return 'Independent resolution required';
  if (doc.reviewDecision === 'MANUALLY_REVIEWED')
    return 'Review no longer current';
  return 'Needs review';
}
