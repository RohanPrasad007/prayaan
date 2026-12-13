import { z } from 'zod';
import { ApiError, vtFetch } from '@/lib/api-client';
import { declaredPack, quantityUnits, quantityText } from '@/lib/sale-units';
import { readNegotiatedCartItems } from '@/services/api/negotiated-cart-storage';
import { orderApiService } from '@/services/api/order-api.service';
import { cartApiService } from '@/services/api/cart-api.service';
const decimal = z
  .union([z.string(), z.number().finite()])
  .transform(String)
  .refine((v) => {
    try {
      return quantityUnits(v) >= 0n;
    } catch {
      return false;
    }
  }, 'Invalid quantity');
const money = z
  .union([z.string().regex(/^\d+$/), z.number().int().nonnegative().safe()])
  .transform(String);
const oldLine = z.object({
  lot_id: z.uuid(),
  seller_business_id: z.uuid(),
  title_snapshot: z.string(),
  unit_code: z.string(),
  quantity: decimal,
  unit_price_minor: money,
  units_per_pack_snapshot: decimal.nullable().optional(),
});
const oldOrder = z.object({
  id: z.uuid(),
  buyer_business_id: z.uuid(),
  items: z.array(oldLine).min(1).max(100),
});
const listing = z.object({
  id: z.uuid(),
  version: z.number().int().positive(),
  seller_business_id: z.uuid(),
  unit_code: z.string(),
  units_per_pack: decimal.nullable().optional(),
  asking_price_minor: money,
  available_qty: decimal,
  minimum_order_qty: decimal,
  status: z.string(),
  supply_mode: z.string().optional(),
});
export type ReorderLine = {
  lotId: string;
  title: string;
  sellerId: string;
  quantity: string;
  unit: string;
  previousPrice: string | null;
  currentPrice: string | null;
  previousPack: string | null;
  currentPack: string | null;
  version: number | null;
  issues: string[];
};
export type ReorderPreview = {
  orderId: string;
  buyerBusinessId: string;
  lines: ReorderLine[];
  fingerprint: string;
};
export const reorderService = {
  async preview(
    orderId: string,
    buyerBusinessId: string,
  ): Promise<ReorderPreview> {
    const raw = await vtFetch(`/api/v1/orders/${orderId}`, {
      cache: 'no-store',
    });
    const result = oldOrder.safeParse(raw.data);
    if (
      !result.success ||
      result.data.id !== orderId ||
      result.data.buyer_business_id !== buyerBusinessId
    )
      throw Error(
        'The original order is unavailable for the selected Buyer business.',
      );
    const grouped = new Map<string, z.infer<typeof oldLine>[]>();
    for (const line of result.data.items) {
      if (quantityUnits(line.quantity) <= 0n)
        throw Error('Historical quantities are incomplete. Reload the order.');
      grouped.set(line.lot_id, [...(grouped.get(line.lot_id) ?? []), line]);
    }
    const localNegotiated = new Set(
      readNegotiatedCartItems(buyerBusinessId).map((i) => i.listingId),
    );
    const lines = await Promise.all(
      [...grouped].map(async ([lotId, old]): Promise<ReorderLine> => {
        const first = old[0],
          total = old.reduce((n, l) => n + quantityUnits(l.quantity), 0n),
          prices = new Set(old.map((l) => l.unit_price_minor));
        const row: ReorderLine = {
          lotId,
          title: first.title_snapshot,
          sellerId: first.seller_business_id,
          quantity: quantityText(total),
          unit: first.unit_code,
          previousPrice: prices.size === 1 ? first.unit_price_minor : null,
          currentPrice: null,
          previousPack: declaredPack(first.units_per_pack_snapshot),
          currentPack: null,
          version: null,
          issues: [],
        };
        if (localNegotiated.has(lotId))
          row.issues.push(
            'A negotiated cart line already uses this listing. Review/remove it before a catalogue reorder.',
          );
        let current: z.infer<typeof listing>;
        try {
          const res = await vtFetch(`/api/v1/lots/${lotId}`, {
            cache: 'no-store',
          });
          const parsed = listing.safeParse(res.data);
          if (!parsed.success || parsed.data.id !== lotId)
            throw Error(
              'Current listing details are incomplete. Refresh before reordering.',
            );
          current = parsed.data;
        } catch (e) {
          if (e instanceof ApiError && [403, 404].includes(e.status)) {
            row.issues.push('Listing unavailable or no longer accessible.');
            return row;
          }
          throw e;
        }
        row.currentPrice = current.asking_price_minor;
        row.currentPack = declaredPack(current.units_per_pack);
        row.version = current.version;
        if (current.status !== 'PUBLISHED')
          row.issues.push('Listing is not published.');
        if (
          current.seller_business_id === buyerBusinessId ||
          old.some((l) => l.seller_business_id !== current.seller_business_id)
        )
          row.issues.push(
            'Seller changed or the selected business would trade with itself.',
          );
        if (old.some((l) => l.unit_code !== current.unit_code))
          row.issues.push('Sale unit changed.');
        if (
          old.some(
            (l) =>
              BigInt(l.unit_price_minor) !== BigInt(current.asking_price_minor),
          )
        )
          row.issues.push(
            'Current catalogue price differs from historical terms.',
          );
        const samePack = (
          left: string | null | undefined,
          right: string | null | undefined,
        ) =>
          left == null || right == null
            ? left == null && right == null
            : quantityUnits(left) === quantityUnits(right);
        if (
          old.some(
            (l) => !samePack(l.units_per_pack_snapshot, current.units_per_pack),
          )
        )
          row.issues.push('Declared sale units per pack changed.');
        if (total < quantityUnits(current.minimum_order_qty))
          row.issues.push(
            'Combined requested quantity is below the current minimum.',
          );
        if (
          current.supply_mode !== 'ON_DEMAND' &&
          total > quantityUnits(current.available_qty)
        )
          row.issues.push('Combined requested quantity exceeds current stock.');
        return row;
      }),
    );
    return {
      orderId,
      buyerBusinessId,
      lines,
      fingerprint: JSON.stringify({ orderId, buyerBusinessId, lines }),
    };
  },
  async apply(preview: ReorderPreview) {
    if (preview.lines.some((l) => l.issues.length))
      throw Error(
        'Review changed or unavailable lines before creating a new cart.',
      );
    const result = await orderApiService.reorder(
      preview.orderId,
      preview.buyerBusinessId,
    );
    const expected = new Set(preview.lines.map((l) => l.lotId));
    if (
      result.addedLotIds.length !== expected.size ||
      result.addedLotIds.some((id) => !expected.has(id))
    )
      throw new ReorderReadbackError(
        'Server returned different reorder lines. Inspect the cart before retrying.',
      );
    try {
      const cart = await cartApiService.getCart(preview.buyerBusinessId);
      for (const line of preview.lines) {
        const item = cart.items.find(
          (i) => i.listingId === line.lotId && !i.isNegotiated,
        );
        if (
          !item ||
          item.sellerId !== line.sellerId ||
          quantityUnits(item.quantityText ?? item.quantity) !==
            quantityUnits(line.quantity) ||
          item.validationIssue ||
          String(item.unitPriceMinor) !== line.currentPrice
        )
          throw Error('The cart changed during reorder.');
      }
      return cart;
    } catch {
      throw new ReorderReadbackError(
        'Reorder was accepted, but the current cart could not be confirmed. Open and review the cart before another attempt.',
      );
    }
  },
};
export class ReorderReadbackError extends Error {}
