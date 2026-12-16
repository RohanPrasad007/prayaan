import type { VendorCheckoutFreightPreview } from '@vt/api-contract';
export function checkoutPreviewState(
  preview: VendorCheckoutFreightPreview | undefined,
  businessId: string,
  pending: boolean,
  error: boolean,
  now: number,
) {
  if (pending) return 'refreshing';
  if (error) return 'unavailable';
  if (!preview) return 'missing';
  if (preview.buyerBusinessId !== businessId) return 'scope_mismatch';
  const observed = Date.parse(preview.observedAt);
  if (
    !Number.isFinite(observed) ||
    !Number.isFinite(preview.expiresInSeconds) ||
    preview.expiresInSeconds <= 0 ||
    now >= observed + preview.expiresInSeconds * 1000
  )
    return 'expired';
  return 'ready';
}
export function checkoutRecovery(message: string) {
  if (/packing|profile|sale.unit/i.test(message))
    return 'Seller: correct the listing packing declaration. Buyer: refresh freight after the Seller saves the correction.';
  if (/road|route|geometry|provider/i.test(message))
    return 'Buyer: retry the road preview. If it still fails, ask Support to check the routing provider and booked gates.';
  return 'Buyer: refresh the preview and review the returned result before continuing.';
}
