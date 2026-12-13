// Migrate only app-local values. Stored identity remains a hint, never authority.
const previousKey = (key: string) =>
  key.startsWith('prayaan_') ? key.replace(/^prayaan_/, 'vt_') : null;
export function readAppValue(key: string): string | null {
  const current = localStorage.getItem(key);
  const old = previousKey(key);
  if (current !== null || !old) return current;
  const value = localStorage.getItem(old);
  if (value !== null) {
    try {
      localStorage.setItem(key, value);
      localStorage.removeItem(old);
    } catch {
      // Still return the original operation key; migration failure must never
      // cause a caller to generate a second uncertain commercial mutation.
    }
  }
  return value;
}
export function removeAppValue(key: string): void {
  localStorage.removeItem(key);
  const old = previousKey(key);
  if (old) localStorage.removeItem(old);
}
