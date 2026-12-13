/** Cached UI stages are drafts only until the server confirms that stage. */
export function localTripDraftPending(
  serverStatus: unknown,
  cachedStatus: string | null,
  resolvedStatus: string,
): boolean {
  const raw = String(serverStatus).toUpperCase();
  if (
    [
      'DELIVERY_PENDING_CONFIRMATION',
      'DELIVERED',
      'COMPLETED',
      'CANCELLED',
    ].includes(raw)
  )
    return false;
  const confirmedStage: Record<string, string> = {
    LOADING: 'loading',
    AT_DELIVERY: 'at_delivery',
    UNLOADING: 'unloading',
  };
  return (
    ['loading', 'at_delivery', 'unloading'].includes(cachedStatus || '') &&
    resolvedStatus === cachedStatus &&
    confirmedStage[raw] !== resolvedStatus
  );
}
