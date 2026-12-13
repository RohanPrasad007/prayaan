import { readAppValue, removeAppValue } from '@/lib/compatible-storage';
import { getAuthUser, isValidUuid } from '@/lib/api-client';
import type { CartItem } from '@/types/cart';

const PREFIX = 'prayaan_negotiated_cart_items';

function keyFor(buyerBusinessId: string): string | null {
  const actor = getAuthUser<{ userId?: string; id?: string }>();
  const userId = actor?.userId || actor?.id;
  if (!userId || !isValidUuid(buyerBusinessId)) return null;
  return `${PREFIX}:${encodeURIComponent(userId)}:${buyerBusinessId}`;
}

export function readNegotiatedCartItems(buyerBusinessId: string): CartItem[] {
  const key = keyFor(buyerBusinessId);
  if (!key || typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(readAppValue(key) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CartItem =>
      Boolean(
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.offerId === 'string' &&
        typeof item.listingId === 'string' &&
        typeof item.sellerId === 'string' &&
        typeof item.sellerBusinessName === 'string' &&
        typeof item.title === 'string' &&
        typeof item.commodity === 'string' &&
        typeof item.originLocation === 'string' &&
        typeof item.unit === 'string' &&
        typeof item.quantity === 'number' &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0 &&
        typeof item.unitPrice === 'number' &&
        Number.isFinite(item.unitPrice) &&
        item.unitPrice >= 0 &&
        typeof item.lineSubtotal === 'number' &&
        Number.isFinite(item.lineSubtotal) &&
        typeof item.minimumOrderQuantity === 'number' &&
        typeof item.availableQuantity === 'number' &&
        item.isNegotiated === true,
      ),
    );
  } catch {
    return [];
  }
}

export function writeNegotiatedCartItems(
  buyerBusinessId: string,
  items: CartItem[],
): void {
  const key = keyFor(buyerBusinessId);
  if (!key || typeof window === 'undefined') {
    throw new Error(
      'Sign in and select a buyer business before saving a negotiated offer.',
    );
  }
  if (items.length === 0) removeAppValue(key);
  else localStorage.setItem(key, JSON.stringify(items));
}

export function removeNegotiatedCartItems(
  buyerBusinessId: string,
  offerIds: string[],
): void {
  if (offerIds.length === 0) return;
  if (!keyFor(buyerBusinessId) || typeof window === 'undefined') return;
  try {
    const existing = readNegotiatedCartItems(buyerBusinessId);
    writeNegotiatedCartItems(
      buyerBusinessId,
      existing.filter(
        (item) => !item.offerId || !offerIds.includes(item.offerId),
      ),
    );
  } catch {
    // Cleanup must not turn a confirmed server order or payment into a failure.
  }
}
