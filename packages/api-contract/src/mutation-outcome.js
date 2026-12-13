/** These errors never prove that a prior mutation did not commit. */
export function requiresMutationReconciliation(error) {
  if (!error || typeof error !== 'object') return false;
  const code = error.backendCode ?? error.code;
  return [
    'REQUEST_IN_PROGRESS',
    'REQUEST_RECONCILIATION_REQUIRED',
    'IDEMPOTENCY_ACCESS_CHANGED',
  ].includes(code);
}
