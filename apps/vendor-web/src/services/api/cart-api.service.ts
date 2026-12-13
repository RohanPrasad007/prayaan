import { vtFetch, getActiveBusinessId, isValidUuid } from '@/lib/api-client';
import { minorToRupees } from '@/lib/money-adapter';
import { declaredPack } from '@/lib/sale-units';
import { CartState, CartItem, SupplierCartGroup } from '@/types/cart';
import {
  readNegotiatedCartItems,
  writeNegotiatedCartItems,
} from './negotiated-cart-storage';

function resolveBuyerId(explicitId?: string): string {
  return explicitId || getActiveBusinessId();
}

function cartNumber(
  value: string | number,
  field: string,
  allowZero = false,
): number {
  const parsed = Number(value);
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === '' ||
    !Number.isFinite(parsed) ||
    (allowZero ? parsed < 0 : parsed <= 0)
  ) {
    throw new Error(`Invalid ${field} in cart response.`);
  }
  return parsed;
}

function cartOrigin(value: Record<string, unknown> | null): string {
  if (!value) return '';
  const city = typeof value.city === 'string' ? value.city.trim() : '';
  const locationName =
    typeof value.locationName === 'string' ? value.locationName.trim() : '';
  return [locationName, city].filter(Boolean).join(', ');
}

function calculateCartState(items: CartItem[]): CartState {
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
    items,
    supplierGroups: Array.from(groupsMap.values()),
    totalGoodsAmount,
    totalGoodsAmountMinor: Math.round(totalGoodsAmount * 100),
    itemCount: items.length,
    updatedAt: new Date().toISOString(),
  };
}

export const cartApiService = {
  async getCart(buyerBusinessId?: string): Promise<CartState> {
    const bizId = resolveBuyerId(buyerBusinessId);
    if (!isValidUuid(bizId)) {
      return {
        items: [],
        supplierGroups: [],
        totalGoodsAmount: 0,
        totalGoodsAmountMinor: 0,
        itemCount: 0,
        updatedAt: new Date().toISOString(),
      };
    }

    try {
      const res = await vtFetch<{
        id: string;
        buyerBusinessId: string;
        items: Array<{
          lot_id: string;
          title: string;
          unit_code: string;
          units_per_pack?: string | null;
          supply_mode?: 'STOCKED' | 'ON_DEMAND';
          seller_business_id: string;
          seller_business_name: string | null;
          quantity: string | number;
          asking_price_minor: string | number;
          available_qty: string | number;
          minimum_order_qty: string | number;
          status: string;
          origin_location: Record<string, unknown> | null;
        }>;
      }>('/api/v1/cart', {
        params: { businessId: bizId },
      });

      const items: CartItem[] = (res.data?.items || []).map((i) => {
        const priceMinor = cartNumber(
          i.asking_price_minor,
          'asking price',
          true,
        );
        if (!Number.isSafeInteger(priceMinor))
          throw new Error('Invalid asking price in cart response.');
        const unitPrice = minorToRupees(priceMinor);
        const qty = cartNumber(i.quantity, 'quantity');
        const availableQuantity = cartNumber(
          i.available_qty,
          'available quantity',
          true,
        );
        const minimumOrderQuantity = cartNumber(
          i.minimum_order_qty,
          'minimum order quantity',
        );
        const subtotal = qty * unitPrice;
        const validationIssue: CartItem['validationIssue'] =
          i.status !== 'PUBLISHED'
            ? {
                type: 'listing_removed',
                message:
                  'This listing is no longer published. Remove it before checkout.',
              }
            : i.supply_mode !== 'ON_DEMAND' &&
                availableQuantity < minimumOrderQuantity
              ? {
                  type: 'out_of_stock',
                  message:
                    'Available stock is below the minimum order. Remove this lot before checkout.',
                }
              : i.supply_mode !== 'ON_DEMAND' && qty > availableQuantity
                ? {
                    type: 'stock_exceeded',
                    message: `Only ${availableQuantity} ${i.unit_code} remain available.`,
                    maxAvailable: availableQuantity,
                  }
                : qty < minimumOrderQuantity
                  ? {
                      type: 'below_minimum',
                      message: `The minimum order is now ${minimumOrderQuantity} ${i.unit_code}. Increase the quantity or remove the lot.`,
                    }
                  : undefined;
        return {
          id: i.lot_id,
          listingId: i.lot_id,
          sellerId: i.seller_business_id,
          sellerBusinessName:
            i.seller_business_name?.trim() || 'Seller name unavailable',
          title: i.title,
          commodity: i.title,
          originLocation: cartOrigin(i.origin_location),
          unit: i.unit_code,
          quantity: qty,
          quantityText: String(i.quantity),
          unitsPerPack: declaredPack(i.units_per_pack),
          supplyMode: i.supply_mode,
          unitPrice,
          unitPriceMinor: priceMinor,
          lineSubtotal: subtotal,
          lineSubtotalMinor: Math.round(subtotal * 100),
          minimumOrderQuantity,
          availableQuantity,
          validationIssue,
        };
      });

      const combined = [...items, ...readNegotiatedCartItems(bizId)];
      return calculateCartState(combined);
    } catch (err) {
      throw err;
    }
  },

  async addToCart(
    productId: string,
    quantity: number = 1,
    buyerBusinessId?: string,
  ): Promise<CartState> {
    const bizId = resolveBuyerId(buyerBusinessId);
    if (!isValidUuid(bizId)) {
      throw new Error('Select an active buyer business before adding to cart.');
    }
    try {
      await vtFetch(`/api/v1/cart/items/${productId}`, {
        method: 'PUT',
        body: JSON.stringify({ buyerBusinessId: bizId, quantity }),
      });
    } catch (err: any) {
      if (
        err?.message?.includes(
          'Published lot and available quantity required',
        ) ||
        err?.code === 'LOT_UNAVAILABLE'
      ) {
        throw new Error(
          "Unable to add to cart. The requested quantity must meet the seller's Minimum Order Quantity (MOQ) and cannot exceed available stock.",
        );
      }
      throw err;
    }
    return this.getCart(bizId);
  },

  async updateQuantity(
    cartItemId: string,
    quantity: number,
    buyerBusinessId?: string,
  ): Promise<CartState> {
    const bizId = resolveBuyerId(buyerBusinessId);
    if (!isValidUuid(bizId)) {
      throw new Error(
        'Select an active buyer business before changing the cart.',
      );
    }
    if (quantity <= 0) {
      return this.removeFromCart(cartItemId, bizId);
    }
    await vtFetch(`/api/v1/cart/items/${cartItemId}`, {
      method: 'PUT',
      body: JSON.stringify({ buyerBusinessId: bizId, quantity }),
    });
    return this.getCart(bizId);
  },

  async removeFromCart(
    cartItemId: string,
    buyerBusinessId?: string,
  ): Promise<CartState> {
    const bizId = resolveBuyerId(buyerBusinessId);
    const negotiatedItems = readNegotiatedCartItems(bizId);
    const localItem = negotiatedItems.some((item) => item.id === cartItemId);
    if (localItem) {
      writeNegotiatedCartItems(
        bizId,
        negotiatedItems.filter((item) => item.id !== cartItemId),
      );
      return this.getCart(bizId);
    }
    if (!isValidUuid(bizId)) {
      throw new Error(
        'Select an active buyer business before changing the cart.',
      );
    }
    await vtFetch(`/api/v1/cart/items/${cartItemId}`, {
      method: 'DELETE',
      params: { businessId: bizId },
    });
    return this.getCart(bizId);
  },

  async removeItem(
    cartItemId: string,
    buyerBusinessId?: string,
  ): Promise<CartState> {
    return this.removeFromCart(cartItemId, buyerBusinessId);
  },

  async validateCart(
    buyerBusinessId?: string,
  ): Promise<{ cart: CartState; issuesCount: number }> {
    const cart = await this.getCart(buyerBusinessId);
    return {
      cart,
      issuesCount: cart.items.filter((item) => item.validationIssue).length,
    };
  },

  async clearCart(buyerBusinessId?: string): Promise<void> {
    const bizId = resolveBuyerId(buyerBusinessId);
    const cart = await this.getCart(bizId);
    const localIds = new Set(
      readNegotiatedCartItems(bizId).map((item) => item.id),
    );
    for (const item of cart.items) {
      if (localIds.has(item.id) && item.isNegotiated) continue;
      await vtFetch(`/api/v1/cart/items/${item.listingId}`, {
        method: 'DELETE',
        params: { businessId: bizId },
      });
    }
    if (localIds.size) writeNegotiatedCartItems(bizId, []);
  },
};
