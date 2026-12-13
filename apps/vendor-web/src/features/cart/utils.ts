import type { CartItem, CartState, SupplierCartGroup } from '@/types/cart';

/**
 * Rebuilds CartState totals and supplier groups for a subset of cart items
 * (e.g. separating a single negotiated offer from standard catalogue items).
 */
export function buildFilteredCartState(
  baseCart: CartState,
  items: CartItem[],
): CartState {
  const groupsMap = new Map<string, SupplierCartGroup>();
  for (const item of items) {
    if (!groupsMap.has(item.sellerId)) {
      groupsMap.set(item.sellerId, {
        sellerId: item.sellerId,
        sellerBusinessName: item.sellerBusinessName,
        originLocation: item.originLocation,
        items: [],
        supplierGoodsSubtotal: 0,
      });
    }
    const group = groupsMap.get(item.sellerId)!;
    if (group.items.length && group.originLocation !== item.originLocation) {
      group.originLocation = 'Multiple pickup locations';
    }
    group.items.push(item);
    group.supplierGoodsSubtotal += item.lineSubtotal;
  }

  const totalGoodsAmount = items.reduce(
    (sum, item) => sum + item.lineSubtotal,
    0,
  );

  return {
    ...baseCart,
    items,
    supplierGroups: Array.from(groupsMap.values()),
    totalGoodsAmount,
    totalGoodsAmountMinor: Math.round(totalGoodsAmount * 100),
    itemCount: items.length,
  };
}
