export type VendorWorkspaceMode = 'BUYER' | 'SELLER';
const keyFor = (userId: string, businessId: string) =>
  `vt:vendor:mode:${encodeURIComponent(userId)}:${businessId}`;
export function readVendorMode(
  userId: string,
  businessId: string,
  allowed: readonly VendorWorkspaceMode[],
): VendorWorkspaceMode {
  const fallback = allowed.includes('BUYER')
    ? 'BUYER'
    : allowed.includes('SELLER')
      ? 'SELLER'
      : 'BUYER';
  try {
    const value = localStorage.getItem(keyFor(userId, businessId));
    return (value === 'BUYER' || value === 'SELLER') && allowed.includes(value)
      ? value
      : fallback;
  } catch {
    return fallback;
  }
}
export function saveVendorMode(
  userId: string,
  businessId: string,
  mode: VendorWorkspaceMode,
  allowed: readonly VendorWorkspaceMode[],
): void {
  if (!userId || !businessId || !allowed.includes(mode)) return;
  try {
    localStorage.setItem(keyFor(userId, businessId), mode);
  } catch {
    /* Optional display preference. */
  }
}

/** Only Dashboard URLs select presentation mode; a URL never grants a capability. */
export function requestedVendorMode(
  pathname: string,
  tab: string | null,
): VendorWorkspaceMode | null {
  if (pathname === '/dashboard/seller') return 'SELLER';
  if (pathname === '/dashboard/buyer') return 'BUYER';
  if (pathname !== '/dashboard') return null;
  if (tab === 'seller' || tab === 'selling') return 'SELLER';
  if (tab === 'buyer' || tab === 'buying') return 'BUYER';
  return null;
}
