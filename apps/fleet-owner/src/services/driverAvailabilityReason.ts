/** A duty flag alone is not evidence of a real overlapping assignment. */
export function onTripAvailabilityReason(activeJobRef?: string | null): string {
  const ref = activeJobRef?.trim();
  return ref && ref !== '—'
    ? `Active assignment overlaps current trip (${ref})`
    : 'Driver is still marked on trip. Refresh availability; ask Fleet to check completion if all trips are finished.';
}
