/** A bounded protocol code, never an arbitrary server message or account data. */
export function authDiagnostic(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return;
  const value =
    ('backendCode' in error && error.backendCode) ||
    ('code' in error && error.code);
  return typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(value)
    ? value
    : undefined;
}
