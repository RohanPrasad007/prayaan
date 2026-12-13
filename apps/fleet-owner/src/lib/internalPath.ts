/** Accept only paths within this app before passing them to the client router. */
export function getInternalPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;

  try {
    const parsed = new URL(value, 'https://fleet.local');
    return parsed.origin === 'https://fleet.local'
      ? `${parsed.pathname}${parsed.search}${parsed.hash}`
      : null;
  } catch {
    return null;
  }
}
